import { describe, expect, it } from 'vitest';
import { ROUTE_BUILDERS, SEARCH_PARAMS } from './routes';

describe('ROUTE_BUILDERS', () => {
  it('builds detail paths', () => {
    expect(ROUTE_BUILDERS.chat('c1')).toBe('/chat/c1');
    expect(ROUTE_BUILDERS.document('d1')).toBe('/documents/d1');
  });

  it('scopes a new chat to a document, with the question round-tripping intact', () => {
    const question = 'What are the key obligations & dates?';
    const url = new URL(ROUTE_BUILDERS.askDocument('d1', question), 'http://localhost');
    expect(url.pathname).toBe('/chat');
    expect(url.searchParams.get(SEARCH_PARAMS.document)).toBe('d1');
    expect(url.searchParams.get(SEARCH_PARAMS.question)).toBe(question);
  });

  it('omits the question when there is none', () => {
    expect(ROUTE_BUILDERS.askDocument('d1')).toBe('/chat?doc=d1');
  });

  it('encodes the post-login target', () => {
    expect(ROUTE_BUILDERS.withNext('/login', '/chat?doc=1')).toBe('/login?next=%2Fchat%3Fdoc%3D1');
  });
});
