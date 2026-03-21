import React from 'react';
import { cn } from './utils';
import { Check } from 'lucide-react';

export function ProgressSteps({
    steps,
    currentStep,
    className,
}: {
    steps: { id: string; label: string }[];
    currentStep: string;
    className?: string;
}) {
    const currentIndex = steps.findIndex((s) => s.id === currentStep);

    return (
        <div className={cn('flex items-center w-full', className)}>
            {steps.map((step, index) => {
                const isCompleted = index < currentIndex;
                const isCurrent = index === currentIndex;

                return (
                    <React.Fragment key={step.id}>
                        <div className="flex flex-col items-center gap-1.5">
                            <div
                                className={cn(
                                    'w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium transition-colors',
                                    isCompleted && 'bg-green-600 text-white',
                                    isCurrent && 'bg-primary-600 text-white',
                                    !isCompleted && !isCurrent && 'bg-surface-100 text-surface-400'
                                )}
                            >
                                {isCompleted ? <Check size={14} /> : index + 1}
                            </div>
                            <span
                                className={cn(
                                    'text-xs font-medium whitespace-nowrap',
                                    isCurrent ? 'text-primary-600' : isCompleted ? 'text-green-600' : 'text-surface-400'
                                )}
                            >
                                {step.label}
                            </span>
                        </div>
                        {index < steps.length - 1 && (
                            <div
                                className={cn(
                                    'flex-1 h-px mx-2 mt-[-1.25rem]',
                                    index < currentIndex ? 'bg-green-600' : 'bg-surface-200'
                                )}
                            />
                        )}
                    </React.Fragment>
                );
            })}
        </div>
    );
}
