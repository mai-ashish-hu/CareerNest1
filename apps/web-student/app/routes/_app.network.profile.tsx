import type { LoaderFunctionArgs } from '@remix-run/node';
import { redirect } from '@remix-run/node';
import { withBasePath } from '@careernest/lib';

export async function loader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url);
    const sid = url.searchParams.get('sid');
    if (sid) return redirect(withBasePath(`/viewprofile?sid=${encodeURIComponent(sid)}`));
    return redirect(withBasePath('/network'));
}

export default function NetworkProfileRedirect() { return null; }
