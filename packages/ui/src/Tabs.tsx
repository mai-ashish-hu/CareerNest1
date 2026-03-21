import React from 'react';
import { cn } from './utils';

export function Tabs({
    tabs,
    activeTab,
    onChange,
    className,
}: {
    tabs: { id: string; label: string; count?: number }[];
    activeTab: string;
    onChange: (id: string) => void;
    className?: string;
}) {
    return (
        <div className={cn('flex items-center gap-1 border-b border-surface-200', className)}>
            {tabs.map((tab) => (
                <button
                    key={tab.id}
                    onClick={() => onChange(tab.id)}
                    className={cn(
                        'flex items-center gap-1.5 px-3 py-2 text-sm font-medium transition-colors border-b-2 -mb-px',
                        activeTab === tab.id
                            ? 'border-primary-600 text-primary-600'
                            : 'border-transparent text-surface-500 hover:text-surface-700'
                    )}
                >
                    {tab.label}
                    {tab.count !== undefined && (
                        <span
                            className={cn(
                                'px-1.5 py-0.5 rounded text-xs font-medium',
                                activeTab === tab.id
                                    ? 'bg-primary-50 text-primary-700'
                                    : 'bg-surface-100 text-surface-500'
                            )}
                        >
                            {tab.count}
                        </span>
                    )}
                </button>
            ))}
        </div>
    );
}
