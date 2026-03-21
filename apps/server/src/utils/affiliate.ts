import { env } from '../config/env';

export function buildCourseLink(url: string, platform?: string): string {
    const normalized = typeof url === 'string' ? url.trim() : '';
    if (!normalized) return '';

    if (!env.UDEMY_AFFILIATE_ID) {
        return normalized;
    }

    if ((platform || '').toLowerCase().includes('udemy')) {
        try {
            const parsed = new URL(normalized);
            parsed.searchParams.set('couponCode', parsed.searchParams.get('couponCode') || '');
            parsed.searchParams.set('affiliate', env.UDEMY_AFFILIATE_ID);
            return parsed.toString();
        } catch {
            return normalized;
        }
    }

    return normalized;
}
