import { describe, expect, it } from 'vitest';
import { scrub } from './monitoring';

describe('crash report scrubbing', () => {
  it('removes speaker keys and e-mail addresses anywhere in an event', () => {
    const event = {
      request: { url: 'https://x.test/handsup/speaker/fest/ABCDE/s3cretKey123' },
      exception: { values: [{ value: 'denied at events/fest/organizers/ana@example.com' }] },
      level: 'error',
    };
    expect(scrub(event)).toEqual({
      request: { url: 'https://x.test/handsup/speaker/fest/ABCDE/[key]' },
      exception: { values: [{ value: 'denied at events/fest/organizers/[email]' }] },
      level: 'error',
    });
  });
});
