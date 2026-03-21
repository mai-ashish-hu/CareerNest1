import { redirect } from '@remix-run/node';
import type { LoaderFunctionArgs } from '@remix-run/node';
import { withBasePath } from '@careernest/lib';

export const loader = ({ request }: LoaderFunctionArgs) => {
    return redirect(withBasePath('/dashboard/tenants'));
};

export default function AdminTenants() {
    return null;
}
