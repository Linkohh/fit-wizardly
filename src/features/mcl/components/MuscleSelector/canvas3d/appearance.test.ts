import { describe, expect, it } from 'vitest';
import { appearanceFor, type AppearanceState } from './appearance';

const state = (overrides: Partial<AppearanceState> = {}): AppearanceState => ({
  layer: 'surface',
  selected: [],
  hovered: null,
  highlights: [],
  disabled: [],
  colorByGroup: true,
  ...overrides,
});

describe('appearanceFor', () => {
  it('makes only the chosen layer tappable', () => {
    expect(appearanceFor('pectoralis-major-left', state()).pickable).toBe(true);
    expect(appearanceFor('soleus-left', state()).pickable).toBe(false);
    expect(appearanceFor('soleus-left', state({ layer: 'deep' })).pickable).toBe(true);
    expect(appearanceFor('pectoralis-major-left', state({ layer: 'deep' })).pickable).toBe(false);
  });

  it('keeps deep muscles solid on the surface layer and fades surface muscles on the deep layer', () => {
    expect(appearanceFor('soleus-left', state()).opacity).toBe(1);
    expect(appearanceFor('pectoralis-major-left', state({ layer: 'deep' })).opacity).toBeLessThan(0.2);
    expect(appearanceFor('body-muscles', state({ layer: 'deep' })).opacity).toBeLessThan(0.2);
    expect(appearanceFor('body-bones', state({ layer: 'deep' })).opacity).toBe(1);
  });

  it('shows a selection made on the other layer', () => {
    const selected = ['pectoralis-major-left'];
    expect(appearanceFor('pectoralis-major-left', state({ layer: 'deep', selected })).opacity).toBeGreaterThan(0.2);
    const deep = appearanceFor('soleus-left', state({ selected: ['plantaris-left'] }));
    expect(deep.color).not.toBe(appearanceFor('soleus-left', state()).color);
  });

  it('lights a selected or hovered muscle, and shared meshes follow either muscle', () => {
    const rest = appearanceFor('abs-upper', state());
    const chosen = appearanceFor('abs-upper', state({ selected: ['rectus-abdominis'] }));
    expect(chosen.glow).toBeGreaterThan(rest.glow);
    expect(chosen.color).not.toBe(rest.color);
    expect(appearanceFor('abs-upper', state({ hovered: 'abs-upper' })).glow).toBeGreaterThan(rest.glow);
  });

  it('uses the highlight colour, and disabled wins over everything', () => {
    const highlights = [{ muscleId: 'biceps-left', type: 'focus' as const, intensity: 80 }];
    expect(appearanceFor('biceps-left', state({ highlights })).color).toBe('#8B5CF6');
    const off = appearanceFor('biceps-left', state({ highlights, disabled: ['biceps-left'], selected: ['biceps-left'] }));
    expect(off).toMatchObject({ color: '#6B7280', pickable: false, glow: 0 });
  });

  it('shows the later of two highlights, as the 2D diagram does', () => {
    const highlights = [
      { muscleId: 'biceps-left', type: 'injury' as const, intensity: 40 },
      { muscleId: 'biceps-left', type: 'focus' as const, intensity: 100 },
    ];
    expect(appearanceFor('biceps-left', state({ highlights })).color).toBe('#8B5CF6');
  });
});
