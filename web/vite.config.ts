import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// GitHub Pages serves the app under /handsup; local dev and tests use the root.
const base = (process.env.BASE_PATH ?? '') as '' | `/${string}`;

// GitHub Pages cannot send headers, so SvelteKit writes this as a <meta> tag. Google sign-in
// needs apis.google.com and the auth domain frame; the emulators are plain http on localhost.
function contentSecurityPolicy(emulator: boolean) {
  const emulators = emulator
    ? (['http://localhost:*', 'http://127.0.0.1:*', 'ws://localhost:*', 'ws://127.0.0.1:*'] as const)
    : [];
  return {
    mode: 'hash' as const,
    directives: {
      'default-src': ['self' as const],
      'script-src': ['self' as const, 'https://apis.google.com' as const, ...emulators],
      'style-src': ['self' as const, 'unsafe-inline' as const],
      // cleardot.gif: Firestore's probe to tell a network problem from a server problem
      'img-src': [
        'self' as const,
        'data:' as const,
        'blob:' as const,
        'https://www.google.com/images/cleardot.gif' as const,
      ],
      'connect-src': [
        'self' as const,
        'https://*.googleapis.com' as const,
        'https://*.sentry.io' as const,
        'https://apis.google.com' as const,
        ...emulators,
      ],
      'frame-src': ['self' as const, 'https://*.firebaseapp.com' as const, ...emulators],
      'object-src': ['none' as const],
      'base-uri': ['self' as const],
    },
  };
}

export default defineConfig(({ mode }) => ({
  resolve: { alias: { '#lib': fileURLToPath(new URL('./src/lib', import.meta.url)) } },
  plugins: [
    tailwindcss(),
    sveltekit({
      // SPA fallback so deep links (/e/slug/t/CODE) work on Pages
      adapter: adapter({ fallback: '404.html' }),
      paths: { base, relative: false },
      csp: contentSecurityPolicy(loadEnv(mode, process.cwd()).VITE_USE_EMULATOR === 'true'),
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
}));
