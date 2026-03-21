import type { LoaderFunctionArgs } from '@remix-run/node';
import { redirect } from '@remix-run/node';

export async function loader({ params }: LoaderFunctionArgs) {
    const studentId = params.studentId;
    if (studentId) return redirect(`/viewprofile?sid=${encodeURIComponent(studentId)}`);
    return redirect('/network');
}

export default function Redirect() { return null; }
