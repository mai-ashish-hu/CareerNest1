import React from 'react';
import { cn } from './utils';

export function EmptyState({
    icon,
    title,
    description,
    action,
    className,
}: {
    icon: React.ReactNode;
    title: string;
    description?: string;
    action?: React.ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('flex flex-col items-center justify-center py-12 px-6 text-center', className)}>
            <div className="text-surface-300 mb-3">
                {icon}
            </div>
            <p className="text-sm font-medium text-surface-700 mb-1">{title}</p>
            {description && <p className="text-sm text-surface-400 max-w-xs">{description}</p>}
            {action && <div className="mt-4">{action}</div>}
        </div>
    );
}
