// Crash reporting. Does nothing without VITE_SENTRY_DSN (dev, tests, forks).
// No personal data leaves the browser: no user info, no request bodies, no console output,
// and speaker keys and e-mail addresses are removed from every string.
import type * as SentrySdk from '@sentry/svelte';

let sdk: Promise<typeof SentrySdk> | undefined;
let quotaSent = false;

const EMAIL = /[\w.+-]+(@|%40)[\w-]+(\.[\w-]+)+/g;
const SPEAKER_KEY = /(\/speaker\/[^/\s?#]+\/[^/\s?#]+\/)[^/\s?#]+/g;

export function scrubText(s: string): string {
  return s.replace(SPEAKER_KEY, '$1[key]').replace(EMAIL, '[email]');
}

export function scrub<T>(value: T): T {
  if (typeof value === 'string') return scrubText(value) as T;
  if (Array.isArray(value)) return value.map(scrub) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrub(v)])) as T;
  }
  return value;
}

export function initMonitoring(dsn: string | undefined = import.meta.env.VITE_SENTRY_DSN): void {
  if (!dsn || sdk) return;
  sdk = import('@sentry/svelte').then((Sentry) => {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_RELEASE,
      tracesSampleRate: 0,
      dataCollection: { userInfo: false, cookies: false, httpBodies: [], urlQueryParams: false },
      beforeBreadcrumb: (crumb) => (crumb.category === 'console' ? null : scrub(crumb)),
      beforeSend: (event) => scrub(event),
    });
    return Sentry;
  });
}

/** Reports an error. A spent quota is sent once per visit, so it cannot use up Sentry's too. */
export function report(error: unknown, code?: string): void {
  if (code === 'quota') {
    if (quotaSent) return;
    quotaSent = true;
  }
  void sdk?.then((Sentry) => Sentry.captureException(error, code ? { tags: { code } } : undefined));
}
