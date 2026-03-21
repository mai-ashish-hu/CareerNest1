import { redirect } from '@remix-run/node';
import type { LoaderFunctionArgs } from '@remix-run/node';
import { withBasePath } from '@careernest/lib';

export const loader = ({ request }: LoaderFunctionArgs) => {
    return redirect(withBasePath('/dashboard/settings'));
};

export default function AdminSettings() {
    return null;
}
