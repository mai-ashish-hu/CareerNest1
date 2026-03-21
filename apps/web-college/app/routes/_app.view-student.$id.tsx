import type { LoaderFunctionArgs } from '@remix-run/node';
import { redirect } from '@remix-run/node';

export async function loader({ params }: LoaderFunctionArgs) {
    const studentId = params.id || '';
    return redirect(`/viewprofile?sid=${encodeURIComponent(studentId)}`);
}

export default function ViewStudentRedirect() { return null; }
