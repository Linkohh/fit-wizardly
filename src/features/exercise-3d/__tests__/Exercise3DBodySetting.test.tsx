import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/lib/i18n';
import { Exercise3DBodySetting } from '../components/Exercise3DBodySetting';

afterEach(() => {
  vi.unstubAllEnvs();
  window.localStorage.clear();
});

describe('Exercise3DBodySetting', () => {
  it('is hidden while the 3D feature is off', () => {
    const { container } = render(<Exercise3DBodySetting />);
    expect(container).toBeEmptyDOMElement();
  });

  it('explains how the 3D files are fetched', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    render(<Exercise3DBodySetting />);
    const note = screen.getByText(/stores the 3D files never gets your IP address/);
    // Says who does receive it, not only who doesn't.
    expect(note).toHaveTextContent(/Vercel, receives your IP address/);
  });

  it('starts on Female and saves the choice on this device', () => {
    vi.stubEnv('VITE_FEATURE_3D_EXERCISES', 'true');
    vi.stubEnv('VITE_EXERCISE_3D_BASE_URL', 'https://assets.example.test/v2');
    render(<Exercise3DBodySetting />);
    expect(screen.getByRole('button', { name: 'Female' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Male' }));
    expect(screen.getByRole('button', { name: 'Male' })).toHaveAttribute('aria-pressed', 'true');
    expect(window.localStorage.getItem('fitwizard.exercise3d.prefs.v1')).toBe('{"sex":"male"}');
  });
});
