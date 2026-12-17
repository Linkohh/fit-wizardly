
import React from 'react';
import { StateCard } from '@/components/ui/state-card';
import { BrandTicker } from '@/components/brand/BrandTicker';

export const LoadingScreen = () => {
    return (
        <div className="fixed inset-0 bg-background flex flex-col items-center justify-center gap-6 z-50">
            <div className="h-12 w-[min(92vw,28rem)]">
                <BrandTicker />
            </div>
            <StateCard
                variant="loading"
                title="Loading"
                description="Preparing your FitWizard experience..."
                className="w-[min(92vw,28rem)]"
            />
        </div>
    );
};
