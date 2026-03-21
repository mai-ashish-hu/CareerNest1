import React from 'react';
import { cn } from './utils';

export function Avatar({
    name,
    size = 'md',
    src,
    className,
}: {
    name: string;
    size?: 'sm' | 'md' | 'lg';
    src?: string;
    className?: string;
}) {
    const sizes: Record<string, string> = {
        sm: 'w-8 h-8 text-xs',
        md: 'w-10 h-10 text-sm',
        lg: 'w-14 h-14 text-lg',
    };

    const colors = [
        'bg-primary-600',
        'bg-teal-600',
        'bg-orange-600',
        'bg-rose-600',
        'bg-blue-600',
        'bg-violet-600',
    ];

    const colorIndex = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % colors.length;
    const initials = name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

    if (src) {
        return (
            <img
                src={src}
                alt={name}
                className={cn('rounded-lg object-cover', sizes[size], className)}
            />
        );
    }

    return (
        <div
            className={cn(
                'rounded-lg flex items-center justify-center font-semibold text-white',
                sizes[size],
                colors[colorIndex],
                className
            )}
        >
            {initials}
        </div>
    );
}
