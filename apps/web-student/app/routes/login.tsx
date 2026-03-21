import { Form, useActionData, useNavigation } from '@remix-run/react';
import type { ActionFunctionArgs, LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json, redirect } from '@remix-run/node';
import { withBasePath } from '@careernest/lib';
import { getUserSession, createUserSession, logout } from '~/auth.server';
import { Button, Input } from '@careernest/ui';
import { UserCircle, Lock } from 'lucide-react';

export const meta: MetaFunction = () => [{ title: 'Login - Student Portal - CareerNest' }];

export async function loader({ request }: LoaderFunctionArgs) {
  const { user } = await getUserSession(request);
  if (user) {
    if (user.role === 'student') {
      return redirect(withBasePath('/dashboard'));
    }
    // Invalid/stale session — destroy it
    return logout(request);
  }
  return json({});
}

export async function action({ request }: ActionFunctionArgs) {
  const formData = await request.formData();
  const studentId = (formData.get('studentId') as string)?.trim();
  const password = formData.get('password') as string;
  if (!studentId || !password) return json({ error: 'Student ID and password are required' }, { status: 400 });
  try {
    const apiUrl = process.env.API_URL || 'http://localhost:4000';
    const response = await fetch(`${apiUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId, password }),
    });
    const data = await response.json();
    if (!response.ok) return json({ error: data?.error?.message || 'Invalid credentials' }, { status: 401 });

    const user = data.data.user;

    // Only student role can access the Student Portal
    if (user.role !== 'student') {
      return json({ error: 'Access denied. Only student accounts can access the Student Portal.' }, { status: 403 });
    }

    return createUserSession(request, data.data.token || 'session-token', user, '/dashboard');
  } catch {
    return json({ error: 'Unable to connect to server.' }, { status: 500 });
  }
}

export default function LoginPage() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';
  return (
    <div className="min-h-screen bg-surface-50 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src="/logo-full.png" alt="CareerNest" className="mx-auto h-40 w-auto mb-2" />
          <p className="text-surface-500 mt-1 text-sm">Student Placement Portal</p>
        </div>

        <div className="rounded-lg border border-surface-200 bg-white p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-surface-900">Welcome back</h2>
            <p className="mt-2 text-sm text-surface-500">Sign in with the credentials provided by your college placement cell.</p>
          </div>

          {actionData?.error && (
            <div className="mb-5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-start gap-2">
              <span className="flex-shrink-0 mt-0.5">!</span>
              <span>{actionData.error}</span>
            </div>
          )}

          <Form method="post" className="space-y-4">
            <Input name="studentId" type="text" label="Student ID" placeholder="e.g., 22CSE001" icon={<UserCircle size={18} />} required autoComplete="username" />
            <Input name="password" type="password" label="Password" placeholder="••••••••" icon={<Lock size={18} />} required autoComplete="current-password" />
            <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>{isSubmitting ? 'Signing in...' : 'Sign In'}</Button>
          </Form>

          <div className="mt-6 pt-5 border-t border-surface-100">
            <p className="text-center text-sm text-surface-500">
              Forgot your password? Contact your TPO office.
            </p>
            <p className="text-center text-xs text-surface-400 mt-2">
              Only student accounts can access this portal.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
