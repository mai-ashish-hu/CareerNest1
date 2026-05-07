/// <reference types='@remix-run/dev' />
/// <reference types='vite/client' />

import type { SentryBrowserRuntimeEnv } from '@careernest/lib/sentry';

declare global {
    interface Window {
        ENV: SentryBrowserRuntimeEnv;
    }
}

export { };
