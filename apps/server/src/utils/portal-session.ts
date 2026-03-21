import { createCookieSessionStorage } from '@remix-run/node';
import { env } from '../config/env';

const portalIds = ['admin', 'college', 'student', 'company'] as const;

type PortalSessionShape = {
    token?: string;
    user?: unknown;
};

const storages = new Map<string, ReturnType<typeof createCookieSessionStorage<PortalSessionShape>>>();

function getStorage(portalId: string) {
    let storage = storages.get(portalId);
    if (!storage) {
        storage = createCookieSessionStorage({
            cookie: {
                name: `__careernest_${portalId}_session`,
                httpOnly: true,
                path: '/',
                sameSite: 'lax',
                secrets: [env.SESSION_SECRET],
                secure: env.NODE_ENV === 'production',
            },
        });
        storages.set(portalId, storage);
    }
    return storage;
}

export async function extractPortalSessionToken(cookieHeader?: string): Promise<string | null> {
    if (!cookieHeader) return null;

    for (const portalId of portalIds) {
        try {
            const session = await getStorage(portalId).getSession(cookieHeader);
            const token = session.get('token');
            if (typeof token === 'string' && token.trim()) {
                return token;
            }
        } catch {
            // Ignore parse failures for other portal cookies.
        }
    }

    return null;
}
