import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { Sheet, SheetContent } from './sheet';

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(HTMLElement.prototype, 'releasePointerCapture', {
    configurable: true,
    value: vi.fn(),
  });
  Object.defineProperty(HTMLElement.prototype, 'hasPointerCapture', {
    configurable: true,
    value: vi.fn(() => true),
  });
});

describe('SheetContent', () => {
  it('renders a mobile-friendly close button affordance', () => {
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent>Drawer content</SheetContent>
      </Sheet>,
    );

    const closeButton = screen.getByRole('button', { name: 'Close menu' });

    expect(closeButton).toHaveClass('min-h-[44px]', 'min-w-[44px]');
    expect(closeButton).toHaveClass('bg-transparent', 'border-transparent');
    expect(closeButton.querySelector('svg')).toHaveClass('h-5', 'w-5');
  });

  it('applies caller-provided close button classes without replacing the default affordance', () => {
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent closeButtonClassName="top-[calc(env(safe-area-inset-top,0px)+0.75rem)] bg-white/75">
          Drawer content
        </SheetContent>
      </Sheet>,
    );

    const closeButton = screen.getByRole('button', { name: 'Close menu' });

    expect(closeButton).toHaveClass('min-h-[44px]', 'min-w-[44px]');
    expect(closeButton).toHaveClass(
      'top-[calc(env(safe-area-inset-top,0px)+0.75rem)]',
      'bg-white/75',
    );
  });

  it('closes a right-side gesture drawer when swiped past the threshold', () => {
    const onGestureClose = vi.fn();
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent
          enableGestures
          gestureMode="full-panel"
          onGestureClose={onGestureClose}
          title="FitWizard menu"
          description="Navigation and quick controls"
        >
          Drawer content
        </SheetContent>
      </Sheet>,
    );

    const drawer = screen.getByRole('dialog', { name: 'FitWizard menu' });

    fireEvent.pointerDown(drawer, { pointerId: 1, clientX: 40, clientY: 120 });
    fireEvent.pointerMove(drawer, { pointerId: 1, clientX: 220, clientY: 124 });
    fireEvent.pointerUp(drawer, { pointerId: 1, clientX: 220, clientY: 124 });

    expect(onGestureClose).toHaveBeenCalledTimes(1);
    expect(drawer.style.transform).toBe('');
  });

  it.each(['pointerCancel', 'lostPointerCapture', 'resize', 'reverse'])(
    'clears the swipe without closing on %s',
    (reason) => {
      const onGestureClose = vi.fn();
      render(
        <Sheet open onOpenChange={vi.fn()}>
          <SheetContent enableGestures gestureMode="full-panel" onGestureClose={onGestureClose}>
            Drawer content
          </SheetContent>
        </Sheet>,
      );
      const drawer = screen.getByRole('dialog');
      const start = { pointerId: 2, clientX: 40, clientY: 100 };
      fireEvent.pointerDown(drawer, start);
      fireEvent.pointerMove(drawer, { ...start, clientX: 260 });
      expect(drawer.style.transform).not.toBe('');
      if (reason === 'pointerCancel') fireEvent.pointerCancel(drawer, start);
      if (reason === 'lostPointerCapture') fireEvent.lostPointerCapture(drawer, start);
      if (reason === 'resize') fireEvent.resize(window);
      if (reason === 'reverse') fireEvent.pointerMove(drawer, start);
      expect(drawer.style.transform).toBe('');
      fireEvent.pointerUp(drawer, start);
      expect(onGestureClose).not.toHaveBeenCalled();
    },
  );

  it('uses the newly opened panel width to calculate the threshold', () => {
    const onGestureClose = vi.fn();
    render(
      <Sheet open>
        <SheetContent enableGestures gestureMode="full-panel" onGestureClose={onGestureClose} />
      </Sheet>,
    );
    const drawer = screen.getByRole('dialog');
    vi.spyOn(drawer, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 720));
    fireEvent.pointerDown(drawer, { pointerId: 1, clientX: 10, clientY: 100 });
    fireEvent.pointerMove(drawer, { pointerId: 1, clientX: 95, clientY: 100 });
    fireEvent.pointerUp(drawer, { pointerId: 1, clientX: 95, clientY: 100 });
    expect(onGestureClose).toHaveBeenCalledOnce();
  });

  it('keeps the drawer open for short or vertical gestures', () => {
    const onGestureClose = vi.fn();
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent
          enableGestures
          gestureMode="full-panel"
          onGestureClose={onGestureClose}
          title="FitWizard menu"
          description="Navigation and quick controls"
        >
          Drawer content
        </SheetContent>
      </Sheet>,
    );

    const drawer = screen.getByRole('dialog', { name: 'FitWizard menu' });

    fireEvent.pointerDown(drawer, { pointerId: 1, clientX: 40, clientY: 120 });
    fireEvent.pointerMove(drawer, { pointerId: 1, clientX: 88, clientY: 122 });
    fireEvent.pointerUp(drawer, { pointerId: 1, clientX: 88, clientY: 122 });

    fireEvent.pointerDown(drawer, { pointerId: 2, clientX: 40, clientY: 120 });
    fireEvent.pointerMove(drawer, { pointerId: 2, clientX: 52, clientY: 220 });
    fireEvent.pointerUp(drawer, { pointerId: 2, clientX: 52, clientY: 220 });

    expect(onGestureClose).not.toHaveBeenCalled();
  });

  it('does not start swipe-close gestures from interactive controls', () => {
    const onGestureClose = vi.fn();
    render(
      <Sheet open onOpenChange={vi.fn()}>
        <SheetContent
          enableGestures
          gestureMode="full-panel"
          onGestureClose={onGestureClose}
          title="FitWizard menu"
          description="Navigation and quick controls"
        >
          <button type="button">Theme control</button>
        </SheetContent>
      </Sheet>,
    );

    const drawer = screen.getByRole('dialog', { name: 'FitWizard menu' });
    const button = screen.getByRole('button', { name: 'Theme control' });

    fireEvent.pointerDown(button, { pointerId: 1, clientX: 40, clientY: 120 });
    fireEvent.pointerMove(drawer, { pointerId: 1, clientX: 260, clientY: 124 });
    fireEvent.pointerUp(drawer, { pointerId: 1, clientX: 260, clientY: 124 });

    expect(onGestureClose).not.toHaveBeenCalled();
  });
});
