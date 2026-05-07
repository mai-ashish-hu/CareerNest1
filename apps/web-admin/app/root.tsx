import type { LinksFunction, LoaderFunctionArgs, MetaFunction } from '@remix-run/node';
import { json } from '@remix-run/node';
import {
    Link,
    Links,
    Meta,
    Outlet,
    Scripts,
    ScrollRestoration,
    isRouteErrorResponse,
    useLoaderData,
    useRouteError,
} from '@remix-run/react';
import { captureRemixErrorBoundaryError, withSentry } from '@sentry/remix';
import { serializeSentryBrowserRuntimeEnv, toSentryScopedUser } from '@careernest/lib/sentry';
import { useEffect } from 'react';
import { getUserSession } from '~/auth.server';
import { sentry } from '~/sentry';
import stylesheet from './tailwind.css?url';

export const links: LinksFunction = () => [
    { rel: 'stylesheet', href: stylesheet },
    { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
    { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
];

export const meta: MetaFunction = () => [
    { title: 'CareerNest - Super Admin' },
    { name: 'description', content: 'Super Admin portal for CareerNest platform management' },
];

export async function loader({ request }: LoaderFunctionArgs) {
    const { user } = await getUserSession(request);

    return json({
        sentryEnv: sentry.getPublicEnv(),
        sentryUser: toSentryScopedUser(user),
    });
}

function renderSentryEnvScript(serializedEnv: string) {
    return (
        <script
            dangerouslySetInnerHTML={{
                __html: `window.ENV = ${serializedEnv};`,
            }}
        />
    );
}

function AppShell() {
    const { sentryEnv, sentryUser } = useLoaderData<typeof loader>();

    useEffect(() => {
        sentry.applyUserContext(sentryUser);
    }, [sentryUser]);

    return (
        <html lang="en" className="h-full">
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <Meta />
                <Links />
            </head>
            <body className="h-full">
                <Outlet />
                <ScrollRestoration />
                {renderSentryEnvScript(serializeSentryBrowserRuntimeEnv(sentryEnv))}
                <Scripts />
            </body>
        </html>
    );
}

export default withSentry(AppShell);

export function ErrorBoundary() {
    const error = useRouteError();
    const is404 = isRouteErrorResponse(error) && error.status === 404;

    captureRemixErrorBoundaryError(error);

    return (
        <html lang="en" className="h-full">
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <Meta />
                <Links />
            </head>
            <body className="h-full flex items-center justify-center bg-surface-50">
                <div className="text-center">
                    <h1 className="text-6xl font-bold text-primary-600 mb-4">{is404 ? '404' : 'Oops!'}</h1>
                    <p className="text-xl text-surface-600 mb-6">{is404 ? 'Page not found' : 'Something went wrong'}</p>
                    <Link to="/" className="px-6 py-3 bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors">Go Home</Link>
                </div>
                {renderSentryEnvScript(serializeSentryBrowserRuntimeEnv(sentry.getPublicEnv()))}
                <Scripts />
            </body>
        </html>
    );
}
