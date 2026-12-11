import { describe, expect, it } from 'vitest';
import { parseEventStream } from './sse';

function streamOf(...pieces: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece));
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>) {
  const events = [];
  for await (const event of parseEventStream(stream)) events.push(event);
  return events;
}

describe('parseEventStream', () => {
  it('parses frames split across chunks', async () => {
    const events = await collect(
      streamOf(
        'event: meta\ndata: {"messageId":"m1"}\n\nevent: tok',
        'en\ndata: {"text":"Hel"}\n\nevent: token\ndata: {"text":"lo"}\n\n',
        'event: done\ndata: {}\n\n',
      ),
    );
    expect(events).toEqual([
      { event: 'meta', data: { messageId: 'm1' } },
      { event: 'token', data: { text: 'Hel' } },
      { event: 'token', data: { text: 'lo' } },
      { event: 'done', data: {} },
    ]);
  });

  it('rejects a frame that does not match the contract', async () => {
    await expect(collect(streamOf('event: token\ndata: {"oops":1}\n\n'))).rejects.toThrow();
  });
});
