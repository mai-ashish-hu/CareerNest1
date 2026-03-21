import React, { useEffect, useRef } from 'react';
import { cn } from './utils';
import { X } from 'lucide-react';

export function Modal({
    isOpen,
    onClose,
    title,
    children,
    size = 'md',
}: {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
    const overlayRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onClose();
        };

        if (isOpen) {
            document.addEventListener('keydown', handleEsc);
            document.body.style.overflow = 'hidden';
        }

        return () => {
            document.removeEventListener('keydown', handleEsc);
            document.body.style.overflow = '';
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const sizes: Record<string, string> = {
        sm: 'max-w-md',
        md: 'max-w-lg',
        lg: 'max-w-2xl',
        xl: 'max-w-4xl',
    };

    return (
        <div
            ref={overlayRef}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={(event) => event.target === overlayRef.current && onClose()}
        >
            <div
                className={cn(
                    'flex max-h-[90vh] w-full flex-col overflow-hidden rounded-lg border border-surface-200 bg-white shadow-md',
                    sizes[size]
                )}
            >
                <div className="flex items-center justify-between border-b border-surface-200 px-5 py-4">
                    <h3 className="text-base font-semibold text-surface-900">{title}</h3>
                    <button
                        onClick={onClose}
                        className="rounded-md p-1.5 text-surface-400 transition-colors hover:bg-surface-100 hover:text-surface-700"
                    >
                        <X size={18} />
                    </button>
                </div>
                <div className="overflow-y-auto px-5 py-5">{children}</div>
            </div>
        </div>
    );
}
