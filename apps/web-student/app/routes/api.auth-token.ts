import type { LoaderFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { getUserSession } from '~/auth.server';

/**
 * Returns a scoped indicator that the user is authenticated, WITHOUT
 * leaking the raw JWT/session token to client-side JavaScript.
 *
 * Browser-side uploads should go through the /api/* proxy (which forwards
 * session cookies) instead of making direct API calls with a bearer token.
 */
export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await getUserSession(request);
    if (!token) {
        return json({ error: 'Unauthorized', authenticated: false }, { status: 401 });
    }

    return json({
        authenticated: true,
        apiOrigin: process.env.API_URL ?? null,
    });
}
