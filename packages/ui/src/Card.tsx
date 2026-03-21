import React from 'react';
import { cn } from './utils';

export function Card({ children, className, hover = false }: { children: React.ReactNode; className?: string; hover?: boolean }) {
    return (
        <div className={cn('rounded-lg border border-surface-200 bg-white p-6', hover && 'hover:border-surface-300 hover:shadow-sm transition-all', className)}>
            {children}
        </div>
    );
}

export function StatCard({ title, value, subtitle, icon, trend, className }: {
    title: string; value: string | number; subtitle?: string; icon?: React.ReactNode;
    trend?: { value: number; isPositive: boolean }; className?: string;
}) {
    return (
        <div className={cn('rounded-lg border border-surface-200 bg-white p-5', className)}>
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-sm text-surface-500">{title}</p>
                    <p className="text-2xl font-semibold mt-1 text-surface-900">{value}</p>
                    {subtitle && <p className="text-sm text-surface-400 mt-1">{subtitle}</p>}
                    {trend && (
                        <p className={cn('text-sm font-medium mt-1', trend.isPositive ? 'text-green-600' : 'text-red-600')}>
                            {trend.isPositive ? '↑' : '↓'} {Math.abs(trend.value)}%
                        </p>
                    )}
                </div>
                {icon && <div className="p-2.5 rounded-lg bg-surface-50 text-surface-500">{icon}</div>}
            </div>
        </div>
    );
}
