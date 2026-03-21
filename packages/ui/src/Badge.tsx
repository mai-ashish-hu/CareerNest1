import { cn } from './utils';

export function Badge({ children, variant, className }: { children: React.ReactNode; variant?: string; className?: string }) {
    return (
        <span className={cn('inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium', variant || 'bg-surface-100 text-surface-600', className)}>
            {children}
        </span>
    );
}
