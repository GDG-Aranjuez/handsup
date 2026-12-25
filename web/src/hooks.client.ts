import type { HandleClientError } from '@sveltejs/kit/hooks';
import { initMonitoring, report } from '#lib/monitoring';

initMonitoring();

export const handleError: HandleClientError = ({ error, kind }) => {
  // app and framework errors (404s) are expected; only unknown ones are bugs
  if (kind === 'unknown') report(error);
};
