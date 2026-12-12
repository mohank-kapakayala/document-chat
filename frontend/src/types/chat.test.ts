import { describe, expect, it } from 'vitest';
import { chatSchema } from './chat';

// A chat as the API returns it, with citations saved before and after newer fields existed.
const chat = (citation: Record<string, unknown>) => ({
  id: 'c1',
  title: 'Stipend',
  updatedAt: '2026-12-12T00:00:00.000Z',
  scopeDocumentIds: [],
  messages: [
    {
      id: 'm1',
      role: 'assistant',
      content: 'USD 500 [1]',
      noAnswer: false,
      createdAt: '2026-12-12T00:00:00.000Z',
      citations: [
        {
          index: 1,
          chunkId: 'k1',
          documentId: 'd1',
          versionId: 'v1',
          versionNumber: 1,
          documentName: 'policy.md',
          page: null,
          snippet: 'The stipend is USD 500.',
          ...citation,
        },
      ],
    },
  ],
});

describe('chatSchema', () => {
  it('accepts an answer saved before highlights existed', () => {
    const parsed = chatSchema.parse(chat({ status: 'active' }));
    expect(parsed.messages[0]!.citations[0]!.highlight).toBeNull();
  });

  it('accepts superseded and deleted citations with highlights', () => {
    expect(() =>
      chatSchema.parse(chat({ status: 'superseded', highlight: 'USD 500' })),
    ).not.toThrow();
    expect(() => chatSchema.parse(chat({ status: 'deleted', highlight: null }))).not.toThrow();
  });
});
