import { describe, expect, it } from 'vitest';
import { safeNextPath } from '.';

describe('safeNextPath (open-redirect guard)', () => {
  it.each([
    ['/documents/abc', '/documents/abc'],
    ['/chat?doc=1', '/chat?doc=1'],
  ])('allows same-origin path %s', (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    null,
    '',
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
  ])('rejects %s', (input) => {
    expect(safeNextPath(input)).toBe('/chat');
  });
});
