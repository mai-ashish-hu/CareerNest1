import type { LoaderFunctionArgs } from '@remix-run/node';
import { json } from '@remix-run/node';
import { getUserSession } from '~/auth.server';

export async function loader({ request }: LoaderFunctionArgs) {
    const { token } = await getUserSession(request);
    if (!token) {
        return json({ error: 'Unauthorized' }, { status: 401 });
    }

    return json({
        token,
        apiOrigin: process.env.API_URL ?? null,
    });
}
