export interface TextChunk {
  index: number;
  content: string;
  charStart: number;
  charEnd: number;
}

export interface ChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

/**
 * Splits normalized document text into overlapping chunks suitable for
 * hybrid keyword + vector indexing.
 */
export function chunkText(rawText: string, options: ChunkOptions = {}): TextChunk[] {
  const maxChars = Math.max(100, options.maxChars ?? 800);
  const overlapChars = Math.min(Math.max(0, options.overlapChars ?? 120), Math.floor(maxChars / 2));

  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return [];
  }

  const chunks: TextChunk[] = [];
  let start = 0;
  let index = 0;

  while (start < normalized.length) {
    let end = Math.min(start + maxChars, normalized.length);
    if (end < normalized.length) {
      const lastBreak = normalized.lastIndexOf("\n", end);
      const lastSpace = normalized.lastIndexOf(" ", end);
      const boundary = Math.max(lastBreak, lastSpace);
      if (boundary > start + Math.floor(maxChars * 0.5)) {
        end = boundary;
      }
    }

    const slice = normalized.slice(start, end).trim();
    if (slice.length > 0) {
      chunks.push({
        index,
        content: slice,
        charStart: start,
        charEnd: end,
      });
      index += 1;
    }

    if (end >= normalized.length) {
      break;
    }
    start = Math.max(end - overlapChars, start + 1);
  }

  return chunks;
}
