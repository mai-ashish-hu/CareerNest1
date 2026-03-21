import type { LoaderFunctionArgs } from '@remix-run/node';
import { redirect } from '@remix-run/node';
import { withBasePath } from '@careernest/lib';

// Redirect to drives listing - view and apply are handled via modals on the /drives page
export async function loader({ params }: LoaderFunctionArgs) {
    return redirect(withBasePath('/drives'));
}

export default function DriveRedirect() {
    return null;
}
