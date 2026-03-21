type InlineCertificateViewerProps = {
    url: string;
    title?: string;
    className?: string;
};

function getPathnameLower(url: string): string {
    try {
        return new URL(url, 'http://localhost').pathname.toLowerCase();
    } catch {
        return url.toLowerCase();
    }
}

function isImageUrl(pathname: string): boolean {
    return /\.(png|jpe?g|webp|gif|bmp|svg)$/.test(pathname);
}

function isPdfUrl(pathname: string): boolean {
    return pathname.endsWith('.pdf');
}

export function InlineCertificateViewer({
    url,
    title = 'Certificate preview',
    className,
}: InlineCertificateViewerProps) {
    const trimmedUrl = url.trim();

    if (!trimmedUrl) {
        return null;
    }

    const pathname = getPathnameLower(trimmedUrl);
    const image = isImageUrl(pathname);
    const pdf = isPdfUrl(pathname);

    return (
        <div
            className={[
                'mt-3 overflow-hidden rounded-md border border-surface-200 bg-white',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
        >
            {image ? (
                <img
                    src={trimmedUrl}
                    alt={title}
                    loading="lazy"
                    className="max-h-72 w-full object-contain bg-surface-50"
                />
            ) : (
                <iframe
                    src={pdf ? trimmedUrl : `${trimmedUrl}#toolbar=0`}
                    title={title}
                    loading="lazy"
                    className="h-72 w-full"
                />
            )}
        </div>
    );
}
