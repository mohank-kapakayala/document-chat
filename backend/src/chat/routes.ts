import Anthropic from "@anthropic-ai/sdk";
import { Router, type RequestHandler, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { currentUser } from "../auth/middleware.ts";
import type { AppConfig } from "../config.ts";
import { HttpError } from "../http/errors.ts";
import {
  AnswerRateLimitedError,
  AnswerRefusedError,
  AnswerUnavailableError,
  NO_ANSWER_TEXT, type AnswerModel, type HistoryTurn } from "./answer.ts";
import type { ChatRepository, CitationDto } from "./repository.ts";
import type { Retriever } from "./retrieve.ts";

const idParams = z.object({ id: z.uuid() });
const scopeBody = z.object({ scopeDocumentIds: z.array(z.uuid()).max(100).default([]) });
const askBody = z.object({ content: z.string().trim().min(1).max(4000) });

const RETRIEVAL_LIMIT = 6;
const HISTORY_TURNS = 6;
const NOT_FOUND = () => new HttpError(404, "not_found", "Chat not found.");

export interface ChatDeps {
  config: AppConfig;
  repo: ChatRepository;
  retrieve: Retriever;
  answerModel: AnswerModel;
  requireAuth: RequestHandler;
}

function sendEvent(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/** A message safe to show the user for a failed answer. Details are logged, not sent. */
function describeFailure(err: unknown): { code: string; message: string } {
  if (err instanceof AnswerRefusedError) return { code: "refused", message: err.message };
  if (
    err instanceof AnswerUnavailableError ||
    err instanceof Anthropic.AuthenticationError ||
    err instanceof Anthropic.CredentialsError
  ) {
    return { code: "model_unavailable", message: "The answer service isn't configured. Ask the admin to set the API key." };
  }
  if (err instanceof AnswerRateLimitedError || err instanceof Anthropic.RateLimitError) {
    return {
      code: "rate_limited",
      message: "The answer service has reached its usage limit for now. Try again in a few minutes.",
    };
  }
  return { code: "answer_failed", message: "Something went wrong while answering. Try again." };
}

export function chatRouter({ config, repo, retrieve, answerModel, requireAuth }: ChatDeps): Router {
  const router = Router();
  router.use(requireAuth);

  // Each question costs a model call: cap it per client.
  const askLimiter = rateLimit({
    windowMs: 60_000,
    limit: 20,
    keyGenerator: (_req, res) => currentUser(res).id,
    skip: () => !config.rateLimit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: "rate_limited", message: "Too many questions. Wait a minute." } });
    },
  });

  router.get("/", async (_req, res) => {
    res.json(await repo.list(currentUser(res).id));
  });

  router.post("/", async (req, res) => {
    const { scopeDocumentIds } = scopeBody.parse(req.body ?? {});
    res.status(201).json(await repo.create(currentUser(res).id, scopeDocumentIds));
  });

  router.get("/:id", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const chat = await repo.get(currentUser(res).id, id);
    if (!chat) throw NOT_FOUND();
    res.json(chat);
  });

  router.patch("/:id", async (req, res) => {
    const { id } = idParams.parse(req.params);
    const { scopeDocumentIds } = scopeBody.parse(req.body ?? {});
    const chat = await repo.updateScope(currentUser(res).id, id, scopeDocumentIds);
    if (!chat) throw NOT_FOUND();
    res.json(chat);
  });

  router.delete("/:id", async (req, res) => {
    const { id } = idParams.parse(req.params);
    if (!(await repo.remove(currentUser(res).id, id))) throw NOT_FOUND();
    res.status(204).end();
  });

  // Streams the answer as server-sent events: meta → token* → citations | no_answer → done.
  router.post("/:id/messages", askLimiter, async (req, res) => {
    const { id } = idParams.parse(req.params);
    const { content: question } = askBody.parse(req.body ?? {});
    const userId = currentUser(res).id;
    const chat = await repo.get(userId, id);
    if (!chat) throw NOT_FOUND();

    // Retry: the same question is already the last message and was never answered (the
    // answer failed or was stopped). Reuse it instead of saving the question twice.
    const last = chat.messages.at(-1);
    const isRetry = last?.role === "user" && last.content === question;
    const previous = isRetry ? chat.messages.slice(0, -1) : chat.messages;
    const history: HistoryTurn[] = previous
      .slice(-HISTORY_TURNS)
      .map((message) => ({ role: message.role, content: message.content }));
    if (!isRetry) {
      await repo.addMessage(chat.id, { role: "user", content: question, citations: [], noAnswer: false });
    }

    const controller = new AbortController();
    res.on("close", () => controller.abort());
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    sendEvent(res, "meta", { messageId: crypto.randomUUID() });

    let saved = false;
    const save = async (content: string, citations: CitationDto[], noAnswer: boolean) => {
      if (saved) return;
      saved = true;
      await repo.addMessage(chat.id, { role: "assistant", content, citations, noAnswer });
    };

    try {
      const chunks = await retrieve({
        userId,
        question,
        scopeDocumentIds: chat.scopeDocumentIds,
        limit: RETRIEVAL_LIMIT,
        minSimilarity: config.retrievalMinSimilarity,
      });

      if (chunks.length === 0) {
        // Nothing relevant enough: answer honestly without calling the model.
        sendEvent(res, "token", { text: NO_ANSWER_TEXT });
        sendEvent(res, "no_answer", { reason: NO_ANSWER_TEXT });
        await save(NO_ANSWER_TEXT, [], true);
      } else {
        for await (const part of answerModel.answer({ question, history, chunks, signal: controller.signal })) {
          if (part.type === "text") {
            sendEvent(res, "token", { text: part.text });
          } else if (part.noAnswer) {
            sendEvent(res, "no_answer", { reason: part.content });
            await save(part.content, [], true);
          } else {
            sendEvent(res, "citations", part.citations);
            await save(part.content, part.citations, false);
          }
        }
      }
      sendEvent(res, "done", {});
    } catch (err) {
      if (controller.signal.aborted) {
        // The user pressed Stop. A partial answer has no verified citations, so it is
        // not saved (and can't leak into later turns as history).
      } else {
        const status = err instanceof Anthropic.APIError ? err.status : undefined;
        console.error(`[chat] answer failed${status ? ` (${status})` : ""}:`, err instanceof Error ? err.name : err);
        sendEvent(res, "error", describeFailure(err));
      }
    } finally {
      res.end();
    }
  });

  return router;
}
