type InlineCertificateViewerProps = {
    url: string;
    title?: string;
};

function looksLikeImage(url: string): boolean {
    return /\.(png|jpe?g|gif|webp|svg)(?:$|\?)/i.test(url);
}

function looksLikePdf(url: string): boolean {
    return /\.pdf(?:$|\?)/i.test(url);
}

export function InlineCertificateViewer({
    url,
    title = 'Certificate preview',
}: InlineCertificateViewerProps) {
    const normalizedUrl = typeof url === 'string' ? url.trim() : '';
    if (!normalizedUrl) return null;

    if (looksLikeImage(normalizedUrl)) {
        return (
            <div className="mt-3 overflow-hidden rounded-lg border border-surface-200 bg-white">
                <img
                    src={normalizedUrl}
                    alt={title}
                    loading="lazy"
                    className="max-h-72 w-full object-contain bg-surface-50"
                />
            </div>
        );
    }

    if (looksLikePdf(normalizedUrl)) {
        return (
            <div className="mt-3 overflow-hidden rounded-lg border border-surface-200 bg-white">
                <iframe
                    src={normalizedUrl}
                    title={title}
                    className="h-72 w-full"
                />
            </div>
        );
    }

    return (
        <div className="mt-3 rounded-lg border border-dashed border-surface-200 bg-surface-50 px-4 py-3 text-sm text-surface-600">
            Preview unavailable. Open the certificate in a new tab to view it.
        </div>
    );
}
