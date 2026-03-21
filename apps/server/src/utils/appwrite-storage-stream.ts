import { Readable } from 'stream';
import { Response } from 'express';
import { env } from '../config/env';
import { AppError, NotFoundError, ServiceUnavailableError } from './errors';

type StreamAppwriteStorageFileArgs = {
    bucketId: string;
    fileId: string;
    range?: string;
    cacheMaxAgeSeconds?: number;
    notFoundLabel?: string;
    res: Response;
};

const FORWARDED_HEADERS = [
    'accept-ranges',
    'content-length',
    'content-range',
    'content-type',
    'etag',
    'last-modified',
];

export async function streamAppwriteStorageFile(args: StreamAppwriteStorageFileArgs): Promise<void> {
    const endpoint =
        `${env.APPWRITE_PUBLIC_ENDPOINT.replace(/\/$/, '')}/storage/buckets/`
        + `${encodeURIComponent(args.bucketId)}/files/${encodeURIComponent(args.fileId)}/view`;

    let upstream: globalThis.Response;
    try {
        upstream = await fetch(endpoint, {
            headers: {
                'X-Appwrite-Project': env.APPWRITE_PROJECT_ID,
                'X-Appwrite-Key': env.APPWRITE_API_KEY,
                ...(args.range ? { Range: args.range } : {}),
            },
        });
    } catch (error) {
        throw new ServiceUnavailableError(
            `Failed to reach Appwrite storage: ${(error as Error).message}`,
        );
    }

    if (upstream.status === 404) {
        throw new NotFoundError(args.notFoundLabel || 'File');
    }

    if (!upstream.ok && upstream.status !== 206) {
        throw new AppError(
            upstream.status,
            'STORAGE_PROXY_FAILED',
            `Failed to proxy storage file (HTTP ${upstream.status})`,
        );
    }

    for (const header of FORWARDED_HEADERS) {
        const value = upstream.headers.get(header);
        if (value) {
            args.res.setHeader(header, value);
        }
    }

    args.res.setHeader('cache-control', `private, max-age=${args.cacheMaxAgeSeconds ?? 300}`);
    args.res.status(upstream.status);

    if (!upstream.body) {
        args.res.end();
        return;
    }

    Readable.fromWeb(upstream.body as never).pipe(args.res);
}
