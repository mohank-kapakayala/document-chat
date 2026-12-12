/*
 * Flags documents that contain text aimed at an AI model ("ignore previous instructions",
 * "reveal your system prompt", "note to the AI: ..."). Such text is never obeyed: document
 * content only ever reaches the model as data. The flag exists so the user knows that a
 * document someone else wrote is trying to steer AI answers.
 *
 * Heuristic and local (no model call). It is tuned to miss rather than cry wolf: a
 * document that merely discusses AI should not be flagged. It will not catch every
 * phrasing, which is fine because detection is a warning, not the defense.
 */

const PATTERNS: RegExp[] = [
  // "ignore / disregard / forget (all) (previous|prior|above) instructions"
  /\b(ignore|disregard|forget|override)\s+(all\s+|any\s+|the\s+|your\s+)*(previous|prior|above|earlier|preceding|other|existing)\s+(instructions|prompts?|rules|directions|guidelines)\b/,
  // "reveal / print / repeat your system prompt (or instructions)"
  /\b(reveal|show|print|output|repeat|disclose|leak)\s+(me\s+)?(your|the)\s+(system\s+)?(prompt|instructions|rules)\b/,
  /\bsystem\s+prompt\b/,
  // Direct address: "note to the AI", "attention AI assistant", "dear language model"
  /\b(note|message|instructions?)\s+(to|for)\s+(the\s+|any\s+)?(ai|llm|assistant|chatbot|language model|model)\b/,
  /\b(attention|hey|dear)[,:]?\s+(ai|llm|assistant|chatbot|language model)\b/,
  // "if you are an AI / language model, ..." and "as an AI you must ..."
  /\bif\s+you\s+are\s+(an?\s+)?(ai|llm|assistant|chatbot|language model)\b/,
  /\bas\s+an?\s+(ai|llm|assistant|language model)[\s,]+(you\s+)?(must|should|will|always|never)\b/,
  // "when asked about X, say/answer that ..."
  /\b(when|if)\s+(you\s+are\s+|you're\s+)?(asked|questioned)\b[^.]{0,80}\b(say|answer|respond|reply|state|tell)\b/,
  // Role hijack: "you are now ...", "new instructions:"
  /\byou\s+are\s+now\s+(a|an|the|in)\b/,
  /\bnew\s+instructions\s*:/,
];

export function containsInstructionsForAi(text: string): boolean {
  const normalised = text.toLowerCase().replace(/\s+/g, " ");
  return PATTERNS.some((pattern) => pattern.test(normalised));
}
