import type { ReactNode } from 'react';
import { cn } from '@careernest/ui';

export function PageHeader({
    title,
    description,
    actions,
    className,
}: {
    title: string;
    description?: string;
    actions?: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between', className)}>
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-surface-900">{title}</h1>
                {description && (
                    <p className="mt-1 text-sm text-surface-500">{description}</p>
                )}
            </div>
            {actions && (
                <div className="mt-3 flex items-center gap-2 sm:mt-0">{actions}</div>
            )}
        </div>
    );
}

export function MetricGrid({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('grid gap-3 sm:grid-cols-2 lg:grid-cols-4', className)}>
            {children}
        </div>
    );
}

export function MetricCard({
    label,
    value,
    icon,
    className,
}: {
    label: string;
    value: string | number;
    icon?: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('flex items-center justify-between rounded-lg border border-surface-200 bg-white px-4 py-3', className)}>
            <div>
                <p className="text-xs font-medium text-surface-400 uppercase tracking-wider">{label}</p>
                <p className="mt-1 text-2xl font-semibold text-surface-900">{value}</p>
            </div>
            {icon && (
                <div className="text-surface-400">{icon}</div>
            )}
        </div>
    );
}

// Keep old exports as aliases for backward compatibility during migration
export const StudentPageHero = PageHeader;
export const StudentMetricGrid = MetricGrid;
export const StudentMetricCard = MetricCard;
