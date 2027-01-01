import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useNutritionStore } from '@/stores/nutritionStore';
import { HydrationTracker } from './HydrationTracker';

const water = () => useNutritionStore.getState().getCurrentLog().water;

describe('HydrationTracker', () => {
    beforeEach(() => {
        useNutritionStore.setState({ history: {}, selectedDate: '2026-12-29' });
    });

    it('adds what was tapped, once', () => {
        render(<HydrationTracker />);
        const add = screen.getByRole('button', { name: /\+\s*500/ });
        fireEvent.click(add);
        fireEvent.click(add);
        fireEvent.click(add);
        expect(water()).toBe(1500);
    });
});
