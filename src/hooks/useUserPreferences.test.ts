import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  authUser: { id: 'user-1' } as { id: string } | null,
  from: vi.fn(),
  isSupabaseConfigured: vi.fn(),
  upsertResult: { error: null } as { error: Error | null },
}));

async function loadPreferencesModule({
  singleResponse,
}: {
  singleResponse?: { data: unknown; error: { code?: string } | null };
} = {}) {
  const preferencesQuery = {
    select: vi.fn(),
    eq: vi.fn(),
    single: vi.fn(),
    upsert: vi.fn(),
  };
  preferencesQuery.select.mockReturnValue(preferencesQuery);
  preferencesQuery.eq.mockReturnValue(preferencesQuery);
  preferencesQuery.single.mockResolvedValue(
    singleResponse ?? {
      data: null,
      error: { code: 'PGRST116' },
    }
  );
  preferencesQuery.upsert.mockResolvedValue(mocks.upsertResult);

  mocks.from.mockReturnValue(preferencesQuery);

  const useAuthStoreMock = Object.assign(
    () => ({
      user: mocks.authUser,
    }),
    {
      getState: () => ({
        user: mocks.authUser,
      }),
    }
  );

  vi.doMock('@/lib/supabase', () => ({
    isSupabaseConfigured: mocks.isSupabaseConfigured,
    supabase: {
      from: mocks.from,
    },
  }));

  vi.doMock('@/stores/authStore', () => ({
    useAuthStore: useAuthStoreMock,
  }));

  return import('@/hooks/useUserPreferences');
}

describe('useUserPreferences store behavior', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.authUser = { id: 'user-1' };
    mocks.isSupabaseConfigured.mockReturnValue(true);
    mocks.upsertResult = { error: null };
  });

  it('normalizes legacy cloud settings and queues the migrated settings for persistence', async () => {
    const cloudSettings = {
      haptics: false,
      sounds: false,
      soundsExplicitlySet: false,
    };

    const { usePreferencesStore } = await loadPreferencesModule({
      singleResponse: {
        data: {
          favorites: ['ex-1'],
          collections: {},
          filter_presets: {},
          settings: cloudSettings,
          recently_viewed: ['ex-2'],
          updated_at: '2026-03-20T00:00:00.000Z',
        },
        error: null,
      },
    });

    await usePreferencesStore.getState().loadFromCloud();

    expect(usePreferencesStore.getState().settings).toEqual({
      haptics: false,
      sounds: true,
      soundsExplicitlySet: true,
      reducedMotion: false,
      motionTilt: true,
    });
    expect(usePreferencesStore.getState().lastSyncedAt).toBe('2026-03-20T00:00:00.000Z');
    expect(usePreferencesStore.getState().offlineQueue).toHaveLength(1);
    expect(usePreferencesStore.getState().offlineQueue[0]).toEqual(
      expect.objectContaining({
        type: 'settings',
        payload: {
          haptics: false,
          sounds: true,
          soundsExplicitlySet: true,
          reducedMotion: false,
          motionTilt: true,
        },
      })
    );
  });

  it("ignores a cloud load that finishes after the user signed out", async () => {
    const { usePreferencesStore } = await loadPreferencesModule({
      singleResponse: {
        data: { favorites: ['ex-old-account'], collections: {}, filter_presets: {}, settings: null, recently_viewed: [], updated_at: '2026-03-20T00:00:00.000Z' },
        error: null,
      },
    });
    const pending = usePreferencesStore.getState().loadFromCloud();
    mocks.authUser = null; // signed out while the request was in flight
    await pending;

    expect(usePreferencesStore.getState().favorites).not.toContain('ex-old-account');
  });

  it('keeps a change that is queued while a sync is in flight', async () => {
    const { usePreferencesStore } = await loadPreferencesModule();
    usePreferencesStore.setState({ favorites: [], offlineQueue: [] });

    let finishUpsert: (value: { error: null }) => void = () => {};
    const preferencesQuery = mocks.from() as { upsert: ReturnType<typeof vi.fn> };
    preferencesQuery.upsert.mockReturnValueOnce(
      new Promise((resolve) => {
        finishUpsert = resolve;
      })
    );

    usePreferencesStore.getState().addFavorite('ex-1');
    const sync = usePreferencesStore.getState().syncToCloud();
    usePreferencesStore.getState().addFavorite('ex-2');
    finishUpsert({ error: null });
    await sync;

    const queue = usePreferencesStore.getState().offlineQueue;
    expect(queue).toHaveLength(1);
    expect(queue[0]).toEqual(expect.objectContaining({ type: 'favorite', payload: 'ex-2' }));
  });

  describe('changes that have not been uploaded yet', () => {
    const cloudRow = (overrides: Record<string, unknown> = {}) => ({
      data: {
        favorites: ['ex-cloud'],
        collections: { c1: { id: 'c1', name: 'Legs', exerciseIds: ['ex-1'], createdAt: '2026-12-01T00:00:00.000Z' } },
        filter_presets: {},
        settings: { haptics: true, sounds: true, soundsExplicitlySet: true, reducedMotion: false, motionTilt: true },
        recently_viewed: [],
        updated_at: '2026-12-22T00:00:00.000Z',
        ...overrides,
      },
      error: null,
    });
    const query = () => mocks.from() as { single: ReturnType<typeof vi.fn>; upsert: ReturnType<typeof vi.fn> };

    it('keeps a favourite added offline when the app reopens, and uploads it', async () => {
      const { usePreferencesStore } = await loadPreferencesModule({ singleResponse: cloudRow() });
      usePreferencesStore.setState({ favorites: ['ex-cloud'], offlineQueue: [] });
      usePreferencesStore.getState().addFavorite('ex-offline');

      await usePreferencesStore.getState().loadFromCloud();
      expect(usePreferencesStore.getState().favorites).toEqual(['ex-cloud', 'ex-offline']);

      await usePreferencesStore.getState().syncToCloud();
      expect(query().upsert).toHaveBeenLastCalledWith(expect.objectContaining({ favorites: ['ex-cloud', 'ex-offline'] }));
      expect(usePreferencesStore.getState().favorites).toEqual(['ex-cloud', 'ex-offline']);
      expect(usePreferencesStore.getState().offlineQueue).toEqual([]);
    });

    it('keeps a change made while the startup load is running', async () => {
      const { usePreferencesStore } = await loadPreferencesModule({ singleResponse: cloudRow() });
      const load = usePreferencesStore.getState().loadFromCloud();
      usePreferencesStore.getState().updateSettings({ reducedMotion: true });
      await load;

      expect(usePreferencesStore.getState().settings.reducedMotion).toBe(true);
      expect(usePreferencesStore.getState().favorites).toEqual(['ex-cloud']);
    });

    it('keeps an unsent settings change when old cloud settings are filled in', async () => {
      const { usePreferencesStore } = await loadPreferencesModule({
        singleResponse: cloudRow({ settings: { haptics: true, sounds: true, soundsExplicitlySet: true, reducedMotion: false } }),
      });
      usePreferencesStore.getState().updateSettings({ reducedMotion: true });
      await usePreferencesStore.getState().loadFromCloud();
      await usePreferencesStore.getState().syncToCloud();

      expect(query().upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({ settings: expect.objectContaining({ reducedMotion: true, motionTilt: true }) }),
      );
    });

    it("adds one device's change without dropping what another device saved", async () => {
      const { usePreferencesStore } = await loadPreferencesModule({
        singleResponse: cloudRow({ favorites: ['ex-cloud', 'ex-other-device'] }),
      });
      usePreferencesStore.setState({ favorites: ['ex-cloud'], collections: {}, offlineQueue: [] });
      usePreferencesStore.getState().addFavorite('ex-here');
      await usePreferencesStore.getState().syncToCloud();

      expect(query().upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({
          favorites: ['ex-cloud', 'ex-other-device', 'ex-here'],
          collections: expect.objectContaining({ c1: expect.objectContaining({ name: 'Legs' }) }),
        }),
      );
      expect(usePreferencesStore.getState().favorites).toEqual(['ex-cloud', 'ex-other-device', 'ex-here']);
    });

    it("uploads nothing and keeps the queue when the account's copy can't be read", async () => {
      const { usePreferencesStore } = await loadPreferencesModule({
        singleResponse: { data: null, error: { code: '500' } },
      });
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      usePreferencesStore.setState({ favorites: [], offlineQueue: [] });
      usePreferencesStore.getState().addFavorite('ex-1');
      await usePreferencesStore.getState().syncToCloud();

      expect(query().upsert).not.toHaveBeenCalled();
      expect(usePreferencesStore.getState().offlineQueue).toHaveLength(1);
      consoleError.mockRestore();
    });

    it("ignores a load that started before an upload and finished after it", async () => {
      const { usePreferencesStore } = await loadPreferencesModule({ singleResponse: cloudRow() });
      usePreferencesStore.setState({ favorites: ['ex-cloud'], offlineQueue: [] });
      let finishLoad: (value: unknown) => void = () => {};
      query().single.mockReturnValueOnce(new Promise((resolve) => { finishLoad = resolve; }));

      const load = usePreferencesStore.getState().loadFromCloud();
      usePreferencesStore.getState().addFavorite('ex-new');
      await usePreferencesStore.getState().syncToCloud();
      finishLoad(cloudRow());
      await load;

      expect(usePreferencesStore.getState().favorites).toEqual(['ex-cloud', 'ex-new']);
    });

    it('never runs two uploads at once', async () => {
      const { usePreferencesStore } = await loadPreferencesModule({ singleResponse: cloudRow() });
      let finishFirst: (value: { error: null }) => void = () => {};
      query().upsert.mockReturnValueOnce(new Promise((resolve) => { finishFirst = resolve; }));

      usePreferencesStore.getState().addFavorite('ex-1');
      const first = usePreferencesStore.getState().syncToCloud();
      await vi.waitFor(() => expect(query().upsert).toHaveBeenCalledTimes(1));
      usePreferencesStore.getState().addFavorite('ex-2');
      const second = usePreferencesStore.getState().syncToCloud();
      expect(query().upsert).toHaveBeenCalledTimes(1);

      finishFirst({ error: null });
      await Promise.all([first, second]);
      expect(query().upsert).toHaveBeenCalledTimes(2);
      expect(usePreferencesStore.getState().offlineQueue).toEqual([]);
    });
  });

  it('keeps the whole queue when the sync fails', async () => {
    const { usePreferencesStore } = await loadPreferencesModule();
    usePreferencesStore.setState({ favorites: [], offlineQueue: [] });
    const preferencesQuery = mocks.from() as { upsert: ReturnType<typeof vi.fn> };
    preferencesQuery.upsert.mockResolvedValueOnce({ error: new Error('offline') });
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    usePreferencesStore.getState().addFavorite('ex-1');
    await usePreferencesStore.getState().syncToCloud();

    expect(usePreferencesStore.getState().offlineQueue).toHaveLength(1);
    consoleError.mockRestore();
  });

  it('queues local settings updates and flushes them through cloud sync', async () => {
    const { usePreferencesStore } = await loadPreferencesModule();

    usePreferencesStore.setState({
      favorites: ['ex-1'],
      collections: {
        'collection-1': {
          id: 'collection-1',
          name: 'Strength',
          color: '#111111',
          exerciseIds: ['ex-1'],
          createdAt: '2026-03-20T00:00:00.000Z',
        },
      },
      filterPresets: {
        goal: 'strength',
      },
      settings: {
        haptics: true,
        sounds: true,
        soundsExplicitlySet: true,
        reducedMotion: true,
        motionTilt: false,
      },
      recentlyViewed: ['ex-2'],
      offlineQueue: [],
    });

    usePreferencesStore.getState().updateSettings({
      reducedMotion: false,
      motionTilt: true,
    });

    expect(usePreferencesStore.getState().offlineQueue).toHaveLength(1);

    await usePreferencesStore.getState().processOfflineQueue();

    expect(mocks.from).toHaveBeenCalledWith('user_exercise_preferences');
    expect(usePreferencesStore.getState().offlineQueue).toEqual([]);
    expect(usePreferencesStore.getState().lastSyncedAt).toEqual(expect.any(String));
    const preferencesQuery = mocks.from.mock.results[0]?.value as {
      upsert: ReturnType<typeof vi.fn>;
    };

    expect(preferencesQuery.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-1',
        favorites: ['ex-1'],
        collections: {
          'collection-1': {
            id: 'collection-1',
            name: 'Strength',
            color: '#111111',
            exerciseIds: ['ex-1'],
            createdAt: '2026-03-20T00:00:00.000Z',
          },
        },
        filter_presets: {
          goal: 'strength',
        },
        settings: {
          haptics: true,
          sounds: true,
          soundsExplicitlySet: true,
          reducedMotion: false,
          motionTilt: true,
        },
        recently_viewed: ['ex-2'],
      })
    );
  });
});
