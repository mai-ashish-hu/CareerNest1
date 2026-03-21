import type { LoaderFunctionArgs } from '@remix-run/node';
import { redirect } from '@remix-run/node';

export async function loader({ request }: LoaderFunctionArgs) {
    const url = new URL(request.url);
    const sid = url.searchParams.get('sid');
    if (sid) return redirect(`/viewprofile?sid=${encodeURIComponent(sid)}`);
    return redirect('/network');
}

export default function NetworkProfileRedirect() { return null; }
