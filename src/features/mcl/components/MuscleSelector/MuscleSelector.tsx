import React, { lazy, Suspense, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Moon, Sun, Palette, Undo2, Redo2 } from 'lucide-react';
import { MuscleSelectorProps, ViewType, Muscle, InfoPanelState } from '../../types';
import { getMuscleById } from '../../data/muscles';
import { useMuscleSelection } from '../../hooks/useMuscleSelection';
import { useTheme } from '../../hooks/useTheme';
import { useSculptPrefs } from '../../hooks/useSculptPrefs';
import { getPairedIds, getSideLabel } from '../../lib/pairedMuscles';
import MuscleCanvas from './svg/MuscleCanvas';
import { Anatomy3DBoundary } from './canvas3d/Anatomy3DBoundary';
import { isWebGLSupported } from '@/features/exercise-3d/webgl';
import ViewSwitcher from './ui/ViewSwitcher';
import SculptSlider from './ui/SculptSlider';
import LayerToggle from './ui/LayerToggle';
import MuscleTooltip from './ui/MuscleTooltip';
import InfoPanel from './ui/InfoPanel';
import SelectionSidebar from './ui/SelectionSidebar';
import Legend from './ui/Legend';
import SearchBar from './ui/SearchBar';
import RegionChips from './ui/RegionChips';
import AnatomyResultList from './ui/AnatomyResultList';
import { resolveRegion, resolveSearch, toFocusHighlights, type AnatomyMember, type AnatomyResult } from '../../lib/anatomyEngine';
import { pickViewAndLayer } from '../../lib/anatomyFocus';
import { REGION_CHIPS } from '../../data/taxonomy';
import { SelectedMusclesSheet } from './ui/SelectedMusclesSheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { useAppleMobile } from '@/hooks/use-apple-mobile';
import { useMotionPreferences } from '@/hooks/use-motion-preferences';
import { useInteractionFeedback } from '@/hooks/useInteractionFeedback';
import { getTimedTransition } from '@/lib/motion/tokens';

// three.js and the body models load only where the 3D view is asked for.
const Anatomy3DCanvas = lazy(() => import('./canvas3d/Anatomy3DCanvas'));

const SEARCH_DEBOUNCE_MS = 150;
// In the flow layout the map keeps one height while the selected list grows below it.
const FLOW_CANVAS_HEIGHT =
  'h-[min(56vh,460px)] supports-[height:100dvh]:h-[min(56dvh,460px)] shrink-0';
type ClientPoint = { clientX: number; clientY: number };

export const MuscleSelector: React.FC<MuscleSelectorProps> = ({
  selectedMuscles: controlledSelection,
  onSelectionChange,
  getCanvasSelectionIds,
  multiSelect = true,
  defaultView = 'front',
  showSideView = true,
  showHeader = true,
  showSearch = true,
  showLegend = true,
  showTooltip = true,
  enableTouchPreview = false,
  mobileSelectionLayout = 'contained',
  showInfoPanel = true,
  showSelectionSidebar = true,
  showPresets = true,
  headerControlsMode = 'full',
  renderMode = '2d',
  colorByGroup: initialColorByGroup = true,
  theme: themeProp = 'system',
  accentColor = '#EF4444',
  hoverIntensity = 'default',
  onMuscleHover,
  onMuscleClick,
  onInfoRequest,
  onViewChange,
  onPresetApply,
  highlightedMuscles,
  disabledMuscles,
  animateHighlights = false,
  width = '100%',
  height = '100%',
  className = '',
  customViewBox,
}) => {
  const isMobile = useIsMobile();
  const isAppleMobile = useAppleMobile();
  const { shouldReduceMotion } = useMotionPreferences();
  const { emit } = useInteractionFeedback();
  const isFlowLayout = isMobile && mobileSelectionLayout === 'flow';
  const shouldUseAppleSheet = showSelectionSidebar && isMobile && isAppleMobile && !isFlowLayout;
  const shouldUseAppleHaptics = isMobile && isAppleMobile;
  const showInlineMobileSidebar = showSelectionSidebar && isMobile && (!isAppleMobile || isFlowLayout);
  const showDesktopSidebar = showSelectionSidebar && !isMobile;
  const isEmbeddedHeader = headerControlsMode === 'embedded';
  const showAppearanceControls = !isEmbeddedHeader;

  // Refs
  const canvasRef = useRef<HTMLDivElement>(null);

  // Theme
  const { resolvedTheme, toggleTheme, themeClassName } = useTheme(themeProp);

  // View state
  const [currentView, setCurrentView] = useState<ViewType>(defaultView);
  const { sculptLevel, setSculptLevel, layer, setLayer } = useSculptPrefs();

  // 3D view: once it fails, this selector stays on the 2D diagram.
  const [has3DFailed, setHas3DFailed] = useState(false);
  const use3D = renderMode === '3d' && !has3DFailed && isWebGLSupported();
  const handle3DUnavailable = useCallback(() => {
    setHas3DFailed(true);
    setHover(null);
  }, []);
  // Counts view requests, so that asking for the current view turns a rotated body back.
  const [viewRequest, setViewRequest] = useState(0);

  // Sync view when defaultView prop changes (for controlled usage)
  useEffect(() => {
    setCurrentView(defaultView);
  }, [defaultView]);

  // Color mode
  const [colorByGroup, setColorByGroup] = useState(initialColorByGroup);

  // Selection (controlled or uncontrolled)
  const {
    selectedIds,
    selectedMuscles,
    toggleMuscle,
    selectMuscle,
    deselectMuscle,
    clearSelection,
    setSelection,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useMuscleSelection({
    initialSelection: controlledSelection || [],
    multiSelect,
    onChange: onSelectionChange,
  });

  const [hover, setHover] = useState<{
    muscle: Muscle;
    position: { x: number; y: number };
    inputType: 'mouse' | 'touch';
  } | null>(null);

  // Info panel state
  const [infoPanel, setInfoPanel] = useState<InfoPanelState>({
    isOpen: false,
    muscle: null,
  });

  const [isSelectionSheetOpen, setIsSelectionSheetOpen] = useState(false);
  const [selectionSheetSnap, setSelectionSheetSnap] = useState<number | string | null>(0.22);

  // Handlers
  const handleViewChange = useCallback(
    (view: ViewType) => {
      setCurrentView(view);
      setViewRequest((count) => count + 1);
      onViewChange?.(view);
    },
    [onViewChange]
  );

  // A hovered muscle can become a ghost or disappear when the view or layer changes
  // under a stationary pointer, so drop hover and tooltip state when either changes.
  useEffect(() => {
    setHover(null);
  }, [currentView, layer]);

  const handleMuscleHover = useCallback(
    (muscle: Muscle | null, point?: ClientPoint, inputType: 'mouse' | 'touch' = 'mouse') => {
      if (muscle && point && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        setHover({
          muscle,
          position: { x: point.clientX - rect.left, y: point.clientY - rect.top },
          inputType,
        });
      } else {
        setHover(null);
      }
      onMuscleHover?.(muscle);
    },
    [onMuscleHover]
  );

  const handleTouchMuscleHover = useCallback(
    (muscle: Muscle | null, point?: ClientPoint) => handleMuscleHover(muscle, point, 'touch'),
    [handleMuscleHover]
  );

  const handleMuscleClick = useCallback(
    (muscle: Muscle) => {
      let wasSelected: boolean;

      const groupIds = getCanvasSelectionIds?.(muscle.id);
      if (groupIds || currentView === 'side') {
        const disabled = new Set(disabledMuscles);
        const ids = (groupIds ?? getPairedIds(muscle.id)).filter((id) => !disabled.has(id));
        if (ids.length === 0) return;
        const isSelected = (id: string) => selectedIds.includes(id);
        // A saved wizard group is selected even if only one of its members is highlighted.
        wasSelected = groupIds ? ids.some(isSelected) : ids.every(isSelected);

        if (wasSelected) {
          setSelection(multiSelect ? selectedIds.filter((id) => !ids.includes(id)) : []);
        } else {
          setSelection(
            multiSelect ? [...selectedIds, ...ids.filter((id) => !selectedIds.includes(id))] : ids
          );
        }
      } else {
        wasSelected = selectedIds.includes(muscle.id);
        toggleMuscle(muscle.id);
      }

      onMuscleClick?.(muscle);
      void emit(wasSelected ? 'deselect' : 'select');
    },
    [currentView, disabledMuscles, getCanvasSelectionIds, multiSelect, selectedIds, setSelection, toggleMuscle, onMuscleClick, emit]
  );

  const handleMuscleLongPress = useCallback(
    (muscle: Muscle) => {
      setInfoPanel({ isOpen: true, muscle });
      onInfoRequest?.(muscle);
      void emit('longPressInfo');

      // Switch to a view where this muscle is visible
      if (!muscle.views.includes(currentView) && muscle.views.length > 0) {
        setCurrentView(muscle.views[0]);
      }
    },
    [onInfoRequest, emit, currentView]
  );

  const handleCloseInfo = useCallback(() => {
    setInfoPanel({ isOpen: false, muscle: null });
  }, []);

  const handleInfoMuscleClick = useCallback(
    (muscleId: string) => {
      const muscle = getMuscleById(muscleId);
      if (muscle) {
        selectMuscle(muscleId);
        void emit('select');
        setInfoPanel({ isOpen: true, muscle });
        // Switch to a view where this muscle is visible
        if (!muscle.views.includes(currentView) && muscle.views.length > 0) {
          setCurrentView(muscle.views[0]);
        }
      }
    },
    [selectMuscle, currentView, emit]
  );

  // Anatomy focus: the muscles matched by the search box or a region chip.
  // Both inputs set this one piece of state, so they always light up the same shapes.
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRegionId, setActiveRegionId] = useState<string | null>(null);
  const [anatomyFocus, setAnatomyFocus] = useState<AnatomyResult | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyAnatomyFocus = useCallback(
    (result: AnatomyResult | null) => {
      setAnatomyFocus(result);
      if (!result || result.muscleIds.length === 0) return;
      const next = pickViewAndLayer(result.muscleIds, { view: currentView, layer }, showSideView);
      if (next.view !== currentView) handleViewChange(next.view);
      else setViewRequest((count) => count + 1);
      if (next.layer !== layer) setLayer(next.layer);
    },
    [currentView, layer, showSideView, handleViewChange, setLayer]
  );

  // The debounced search fires later, so it must call the latest applyAnatomyFocus.
  const applyAnatomyFocusRef = useRef(applyAnatomyFocus);
  useEffect(() => {
    applyAnatomyFocusRef.current = applyAnatomyFocus;
  }, [applyAnatomyFocus]);

  const cancelPendingSearch = useCallback(() => {
    if (searchTimerRef.current !== null) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
  }, []);

  useEffect(() => cancelPendingSearch, [cancelPendingSearch]);

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      setActiveRegionId(null);
      cancelPendingSearch();
      searchTimerRef.current = setTimeout(() => {
        searchTimerRef.current = null;
        applyAnatomyFocusRef.current(resolveSearch(value)[0] ?? null);
      }, SEARCH_DEBOUNCE_MS);
    },
    [cancelPendingSearch]
  );

  const handleRegionToggle = useCallback(
    (regionId: string) => {
      cancelPendingSearch();
      setSearchQuery('');
      if (activeRegionId === regionId) {
        setActiveRegionId(null);
        applyAnatomyFocus(null);
      } else {
        setActiveRegionId(regionId);
        applyAnatomyFocus(resolveRegion(regionId));
      }
    },
    [activeRegionId, applyAnatomyFocus, cancelPendingSearch]
  );

  const handleClearAnatomyFocus = useCallback(() => {
    cancelPendingSearch();
    setSearchQuery('');
    setActiveRegionId(null);
    setAnatomyFocus(null);
  }, [cancelPendingSearch]);

  const selectFocusedIds = useCallback(
    (ids: string[]) => {
      const disabled = new Set(disabledMuscles);
      const allowed = ids.filter((id) => !disabled.has(id));
      if (allowed.length === 0) return;
      // Single-select replaces the selection with this one muscle (both sides, like a side-view click).
      setSelection(multiSelect ? [...selectedIds, ...allowed.filter((id) => !selectedIds.includes(id))] : allowed);
      void emit('select');
    },
    [disabledMuscles, multiSelect, selectedIds, setSelection, emit]
  );

  const handleSelectFocusMember = useCallback(
    (member: AnatomyMember) => selectFocusedIds(member.muscleIds),
    [selectFocusedIds]
  );

  // Bulk selection only makes sense when several muscles can be selected at once.
  const handleSelectAllFocus = useCallback(() => {
    if (anatomyFocus && multiSelect) selectFocusedIds(anatomyFocus.muscleIds);
  }, [anatomyFocus, multiSelect, selectFocusedIds]);

  // Selected muscles keep their selected look; only the rest get the focus highlight.
  const canvasHighlights = useMemo(() => {
    const focusIds = (anatomyFocus?.muscleIds ?? []).filter((id) => !selectedIds.includes(id));
    return [...(highlightedMuscles ?? []), ...toFocusHighlights(focusIds)];
  }, [anatomyFocus, highlightedMuscles, selectedIds]);

  const anatomyFocusTitle = anatomyFocus
    ? anatomyFocus.source === 'region'
      ? REGION_CHIPS.find((chip) => chip.id === activeRegionId)?.label ?? anatomyFocus.node.name
      : anatomyFocus.node.name
    : '';

  const handleRemoveMuscle = useCallback(
    (muscleId: string) => {
      deselectMuscle(muscleId);
      void emit('deselect');
    },
    [deselectMuscle, emit]
  );

  const handleViewMuscleInfo = useCallback((muscle: Muscle) => {
    setIsSelectionSheetOpen(false);
    setInfoPanel({ isOpen: true, muscle });
    onInfoRequest?.(muscle);
  }, [onInfoRequest]);

  const handleOpenSelectionSheet = useCallback(() => {
    setSelectionSheetSnap(0.22);
    if (shouldUseAppleHaptics) {
      void emit('sheetOpen');
    }
  }, [emit, shouldUseAppleHaptics]);

  const handleSelectionSheetSnap = useCallback(() => {
    if (shouldUseAppleHaptics) {
      void emit('sheetSnap');
    }
  }, [emit, shouldUseAppleHaptics]);

  const diagram = (
    <motion.div
      className="w-full h-full flex items-center justify-center"
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={getTimedTransition('base', shouldReduceMotion)}
    >
      <div className="w-full h-full max-w-lg">
        <MuscleCanvas
          view={currentView}
          selectedMuscles={selectedIds}
          hoveredMuscle={hover?.muscle.id ?? null}
          highlightedMuscles={canvasHighlights}
          disabledMuscles={disabledMuscles}
          colorByGroup={colorByGroup}
          accentColor={accentColor}
          animateHighlights={!shouldReduceMotion && animateHighlights}
          hoverIntensity={hoverIntensity}
          enableTouchInfo={isAppleMobile && isMobile}
          enableTouchPreview={enableTouchPreview}
          longPressMs={380}
          reduceMotion={shouldReduceMotion}
          onMuscleHover={handleMuscleHover}
          onTouchMuscleHover={handleTouchMuscleHover}
          onMuscleClick={handleMuscleClick}
          onMuscleLongPress={handleMuscleLongPress}
          customViewBox={customViewBox}
          sculptLevel={sculptLevel}
          layer={layer}
        />
      </div>
    </motion.div>
  );

  return (
    <div
      data-testid="muscle-selector-root"
      className={`relative flex flex-col md:flex-row ${(className || '').includes('bg-transparent') ? '' : 'surface-premium surface-premium-stroke'} ${themeClassName} ${className || ''}`}
      style={{ width, height }}
    >
      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0" data-testid="muscle-selector-main">
        {/* Header / Controls */}
        {showHeader && (
          <div className="flex items-center justify-between gap-3 p-3 sm:p-4 border-b border-border/30 dark:border-white/10 overflow-hidden">
            <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
              {/* View Switcher */}
              <div className="shrink-0">
                <ViewSwitcher
                  currentView={currentView}
                  showSideView={showSideView}
                  onViewChange={handleViewChange}
                />
              </div>

              {/* Search */}
              {showSearch && (
                <div className="min-w-0 flex-1 md:max-w-[13rem] lg:max-w-[16rem] transition-all duration-300">
                  <SearchBar value={searchQuery} onChange={handleSearchChange} />
                </div>
              )}
            </div>

            {!isMobile && (
              <div className="flex flex-shrink-0 items-center gap-2">
                {/* Undo/Redo */}
                <div className="ml-1 flex flex-shrink-0 items-center gap-2 border-l border-border/30 dark:border-white/10 pl-2">
                  <button
                    onClick={undo}
                    disabled={!canUndo}
                    className={`
                      p-2 rounded-lg transition-colors
                      ${canUndo
                        ? 'bg-muted/30 dark:bg-white/5 text-foreground hover:bg-muted/50 dark:hover:bg-white/10'
                        : 'bg-muted/30 dark:bg-white/5 text-foreground/20 cursor-not-allowed'
                      }
                    `}
                    title="Undo (Ctrl+Z)"
                    aria-label="Undo"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={redo}
                    disabled={!canRedo}
                    className={`
                      p-2 rounded-lg transition-colors
                      ${canRedo
                        ? 'bg-muted/30 dark:bg-white/5 text-foreground hover:bg-muted/50 dark:hover:bg-white/10'
                        : 'bg-muted/30 dark:bg-white/5 text-foreground/20 cursor-not-allowed'
                      }
                    `}
                    title="Redo (Ctrl+Shift+Z)"
                    aria-label="Redo"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                </div>

                {showAppearanceControls ? (
                  <>
                    {/* Color mode toggle */}
                    <button
                      onClick={() => setColorByGroup(!colorByGroup)}
                      className={`
                        p-2 rounded-lg transition-colors
                        ${colorByGroup
                          ? 'bg-primary/20 text-primary-300 ring-1 ring-primary/50'
                          : 'bg-muted/30 dark:bg-white/5 text-muted-foreground hover:bg-muted/50 dark:hover:bg-white/10 hover:text-foreground'
                        }
                      `}
                      title={colorByGroup ? 'Disable color by group' : 'Enable color by group'}
                      aria-label="Toggle color by group"
                    >
                      <Palette className="w-4 h-4" />
                    </button>

                    {/* Theme toggle */}
                    <button
                      onClick={toggleTheme}
                      className="p-2 rounded-lg bg-muted/30 dark:bg-white/5 text-muted-foreground hover:bg-muted/50 dark:hover:bg-white/10 hover:text-foreground transition-colors"
                      title={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                      aria-label="Toggle selector theme"
                    >
                      {resolvedTheme === 'dark' ? (
                        <Sun className="w-4 h-4" />
                      ) : (
                        <Moon className="w-4 h-4" />
                      )}
                    </button>
                  </>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* Sculpt controls (slim second row; the header row is too tight) */}
        {showHeader && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 md:py-2 sm:px-4 border-b border-border/30 dark:border-white/10">
            {/* Sculpt shades the 2D diagram only. */}
            {!use3D && (
              <div data-testid="sculpt-slider" className="shrink-0">
                <SculptSlider value={sculptLevel} onChange={setSculptLevel} />
              </div>
            )}
            <div data-testid="layer-toggle" className="shrink-0">
              <LayerToggle value={layer} onChange={setLayer} />
            </div>
            {showSearch && (
              <div className="min-w-0 basis-full">
                <RegionChips activeRegionId={activeRegionId} onToggle={handleRegionToggle} />
              </div>
            )}
          </div>
        )}

        {/* Legend */}
        {showLegend && (
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800">
            <Legend />
          </div>
        )}

        {/* Matches from search or a region chip */}
        {anatomyFocus && (
          <AnatomyResultList
            result={anatomyFocus}
            title={anatomyFocusTitle}
            current={{ view: currentView, layer }}
            selectedIds={selectedIds}
            onSelectMember={handleSelectFocusMember}
            onSelectAll={multiSelect ? handleSelectAllFocus : undefined}
            onClear={handleClearAnatomyFocus}
          />
        )}

        {/* SVG Canvas Area */}
        <div
          ref={canvasRef}
          className={`${isFlowLayout ? FLOW_CANVAS_HEIGHT : 'flex-1'} relative overflow-hidden p-2 sm:p-4`}
          data-testid="muscle-selector-canvas-area"
        >
          {use3D ? (
            <Anatomy3DBoundary onError={handle3DUnavailable}>
              <Suspense fallback={diagram}>
                <Anatomy3DCanvas
                  view={currentView}
                  viewRequest={viewRequest}
                  layer={layer}
                  selectedMuscles={selectedIds}
                  hoveredMuscle={hover?.muscle.id ?? null}
                  highlightedMuscles={canvasHighlights}
                  disabledMuscles={disabledMuscles}
                  colorByGroup={colorByGroup}
                  enableTouchPreview={enableTouchPreview}
                  longPressMs={380}
                  fallback={diagram}
                  onMuscleHover={handleMuscleHover}
                  onTouchMuscleHover={handleTouchMuscleHover}
                  onMuscleClick={handleMuscleClick}
                  onUnavailable={handle3DUnavailable}
                />
              </Suspense>
            </Anatomy3DBoundary>
          ) : (
            diagram
          )}

          {/* Tooltip */}
          {showTooltip && hover && (
            <MuscleTooltip
              muscle={hover.muscle}
              label={currentView === 'side' ? getSideLabel(hover.muscle.name) : undefined}
              position={hover.position}
              visible
              inputType={hover.inputType}
              containerRef={canvasRef}
            />
          )}
        </div>
      </div>

      {/* Selection Sidebar (Desktop) */}
      {showDesktopSidebar && (
        <div className="w-full md:w-72 md:flex-shrink-0 min-h-0" data-testid="muscle-selector-sidebar">
          <SelectionSidebar
            selectedMuscles={selectedMuscles}
            onRemoveMuscle={handleRemoveMuscle}
            onClearAll={clearSelection}
            onViewInfo={handleViewMuscleInfo}
            showPresets={showPresets}
            reduceMotion={shouldReduceMotion}
            onPresetSelect={(muscleIds, presetId) => {
              setSelection(muscleIds);
              onPresetApply?.(presetId, muscleIds);
            }}
            currentSelectionIds={selectedIds}
          />
        </div>
      )}

      {/* Selection Sidebar (phones without the Apple sheet). Contained: it takes 40% once muscles are
          selected, and steps back to 26% while empty or while a search or region is active, so the body
          map keeps its room. Flow: it grows to fit the list and the page scrolls. */}
      {showInlineMobileSidebar && (
        <div
          className={
            isFlowLayout
              ? 'w-full shrink-0'
              : `w-full ${selectedIds.length > 0 && !anatomyFocus ? 'h-[40%]' : 'h-[26%]'} shrink-0 min-h-0 flex flex-col`
          }
          data-testid="muscle-selector-sidebar"
        >
          <SelectionSidebar
            flow={isFlowLayout}
            touchActions
            selectedMuscles={selectedMuscles}
            onRemoveMuscle={handleRemoveMuscle}
            onClearAll={clearSelection}
            onViewInfo={handleViewMuscleInfo}
            showPresets={showPresets}
            reduceMotion={shouldReduceMotion}
            onPresetSelect={(muscleIds, presetId) => {
              setSelection(muscleIds);
              onPresetApply?.(presetId, muscleIds);
            }}
            currentSelectionIds={selectedIds}
          />
        </div>
      )}

      {/* Selection Sheet (Apple mobile only) */}
      {shouldUseAppleSheet && (
        <SelectedMusclesSheet
          open={isSelectionSheetOpen}
          selectedCount={selectedMuscles.length}
          activeSnapPoint={selectionSheetSnap}
          onOpenChange={setIsSelectionSheetOpen}
          onActiveSnapPointChange={setSelectionSheetSnap}
          onTriggerOpen={handleOpenSelectionSheet}
          onSnapPointChange={handleSelectionSheetSnap}
        >
          <SelectionSidebar
            mobileSheetMode
            selectedMuscles={selectedMuscles}
            onRemoveMuscle={handleRemoveMuscle}
            onClearAll={clearSelection}
            onViewInfo={handleViewMuscleInfo}
            showPresets={showPresets}
            reduceMotion={shouldReduceMotion}
            onPresetSelect={(muscleIds, presetId) => {
              setSelection(muscleIds);
              onPresetApply?.(presetId, muscleIds);
            }}
            currentSelectionIds={selectedIds}
          />
        </SelectedMusclesSheet>
      )}

      {/* Info Panel (overlay) */}
      {showInfoPanel && (
        <InfoPanel
          muscle={infoPanel.muscle}
          isOpen={infoPanel.isOpen}
          reduceMotion={shouldReduceMotion}
          themeClassName={themeClassName}
          onClose={handleCloseInfo}
          onMuscleClick={handleInfoMuscleClick}
        />
      )}
    </div>
  );
};

export default MuscleSelector;
