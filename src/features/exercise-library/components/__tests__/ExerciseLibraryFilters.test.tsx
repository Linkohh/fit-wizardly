import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExerciseLibraryFilters } from '../ExerciseLibraryFilters';

vi.mock('react-i18next', async () => (await import('@/test/englishI18n')).reactI18nextMock);

const baseFilters = { search: '', category: 'all', muscle: 'all', equipment: 'all' };

function renderFilters(overrides: Partial<React.ComponentProps<typeof ExerciseLibraryFilters>> = {}) {
  const props = {
    filters: baseFilters,
    categories: [{ value: 'strength', label: 'Strength' }],
    muscles: [{ value: 'chest', label: 'Chest' }],
    equipment: [{ value: 'barbell', label: 'Barbell' }],
    onChange: vi.fn(),
    onClear: vi.fn(),
    ...overrides,
  };
  render(<ExerciseLibraryFilters {...props} />);
  return props;
}

describe('ExerciseLibraryFilters', () => {
  it('shows search, muscle, equipment and the favorites toggle up front', () => {
    renderFilters();

    expect(screen.getByTestId('exercise-library-filters-grid')).toHaveClass('sm:grid-cols-2');
    expect(screen.getByRole('textbox', { name: /search exercise library/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /filter by muscle/i })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /filter by equipment/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Favorites' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps category and the clear button out of the way until they are needed', () => {
    renderFilters();

    expect(screen.queryByRole('combobox', { name: /filter by category/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /clear exercise library filters/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Fits my setup' })).not.toBeInTheDocument();
  });

  it('opens "More filters" on demand', () => {
    renderFilters();
    fireEvent.click(screen.getByRole('button', { name: 'More filters' }));
    expect(screen.getByRole('combobox', { name: /filter by category/i })).toBeInTheDocument();
  });

  it('shows the category filter whenever a category is already applied', () => {
    renderFilters({ filters: { ...baseFilters, category: 'strength' } });

    expect(screen.getByRole('combobox', { name: /filter by category/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fewer filters' })).toBeInTheDocument();
  });

  it('reports typing, toggles and clearing to the page', () => {
    const props = renderFilters({
      hasActiveFilters: true,
      canFilterBySetup: true,
      onToggleFavorites: vi.fn(),
      onToggleFitsSetup: vi.fn(),
    });

    fireEvent.change(screen.getByRole('textbox', { name: /search exercise library/i }), {
      target: { value: 'row' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fits my setup' }));
    fireEvent.click(screen.getByRole('button', { name: /clear exercise library filters/i }));

    expect(props.onChange).toHaveBeenCalledWith('search', 'row');
    expect(props.onToggleFavorites).toHaveBeenCalledTimes(1);
    expect(props.onToggleFitsSetup).toHaveBeenCalledTimes(1);
    expect(props.onClear).toHaveBeenCalledTimes(1);
  });

  it('reflects pressed toggles for assistive tech', () => {
    renderFilters({ onlyFavorites: true, canFilterBySetup: true, onlyFitsSetup: true });

    expect(screen.getByRole('button', { name: 'Favorites' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Fits my setup' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders and toggles the 3D guides chip only when 3D filtering is enabled', () => {
    const { unmount } = render(
      <ExerciseLibraryFilters
        filters={baseFilters}
        categories={[]}
        muscles={[]}
        equipment={[]}
        onChange={vi.fn()}
        onClear={vi.fn()}
        canFilterBy3D={false}
      />
    );
    expect(screen.queryByRole('button', { name: '3D guides' })).not.toBeInTheDocument();
    unmount();

    const onToggle3D = vi.fn();
    renderFilters({ canFilterBy3D: true, only3D: true, onToggle3D });
    const chip = screen.getByRole('button', { name: '3D guides' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(chip);
    expect(onToggle3D).toHaveBeenCalledTimes(1);
  });
});
