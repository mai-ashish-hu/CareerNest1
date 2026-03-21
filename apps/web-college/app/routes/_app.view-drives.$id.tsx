import type { LoaderFunctionArgs } from '@remix-run/node';
import { redirect } from '@remix-run/node';

export async function loader({ params }: LoaderFunctionArgs) {
    return redirect(`/drives/${params.id}`);
}

export default function ViewDriveRedirect() { return null; }
