import type { LoaderFunctionArgs } from '@remix-run/node';
import { redirect } from '@remix-run/node';
import { withBasePath } from '@careernest/lib';

export async function loader({ params }: LoaderFunctionArgs) {
    const studentId = params.studentId;
    if (studentId) return redirect(withBasePath(`/viewprofile?sid=${encodeURIComponent(studentId)}`));
    return redirect(withBasePath('/network'));
}

export default function Redirect() { return null; }
