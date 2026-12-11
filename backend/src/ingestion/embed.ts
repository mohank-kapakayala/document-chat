import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

export const EMBEDDING_DIMENSIONS = 384;
const MODEL = "Xenova/bge-small-en-v1.5";
// bge v1.5 retrieves better when the query (not the passage) carries this instruction.
const QUERY_PREFIX = "Represent this sentence for searching relevant passages: ";
const BATCH_SIZE = 16;

export interface Embedder {
  embedPassages(texts: string[], onProgress?: (fraction: number) => void): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

/**
 * Runs bge-small locally (ONNX, CPU), so indexing needs no API key and document text
 * never leaves the server for embedding. The model downloads once on first use.
 */
export function createLocalEmbedder(): Embedder {
  let extractor: Promise<FeatureExtractionPipeline> | undefined;
  const load = () => (extractor ??= pipeline("feature-extraction", MODEL, { dtype: "q8" }));

  async function embed(texts: string[]): Promise<number[][]> {
    const output = await (await load())(texts, { pooling: "cls", normalize: true });
    return output.tolist() as number[][];
  }

  return {
    async embedPassages(texts, onProgress) {
      const vectors: number[][] = [];
      for (let i = 0; i < texts.length; i += BATCH_SIZE) {
        vectors.push(...(await embed(texts.slice(i, i + BATCH_SIZE))));
        onProgress?.(Math.min(1, (i + BATCH_SIZE) / texts.length));
      }
      return vectors;
    },
    async embedQuery(text) {
      const [vector] = await embed([QUERY_PREFIX + text]);
      return vector!;
    },
  };
}

/** pgvector literal: '[0.1,0.2,...]'. */
export function toVectorLiteral(vector: number[]): string {
  return `[${vector.join(",")}]`;
}
