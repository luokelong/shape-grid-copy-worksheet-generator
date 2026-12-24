import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Loader2,
  Lock,
  Paintbrush,
  RefreshCw,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { ShapeGridCanvas } from './components/ShapeGridCanvas';
import type {
  BrushMode,
  DensityLevel,
  HostContext,
  HostTier,
  PaperSize,
  ShapeKind,
  ShapeMode,
  ThemeId,
  ToastNotice,
  WorksheetGrid,
} from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  EXPORT_FALLBACK_TIMEOUT_MS,
  PAPER_CONFIGS,
  createExportRequestId,
  exportSvgStream,
  formatBytes,
  hasReceivedHostInit,
  isStandaloneWindow,
  subscribeExportComplete,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';
import {
  DENSITY_OPTIONS,
  GRID_PRESETS,
  SHAPE_OPTIONS,
  SWATCH_COUNT,
  THEME_OPTIONS,
  THEME_PALETTES,
  VALID_SHAPE_KINDS,
  VALID_THEME_IDS,
  countFilledCells,
  createDefaultReferenceGrid,
  createEmptyGrid,
  generateBalancedGrid,
  generateWorksheetPack,
  remapGridShapes,
  sanitizeGrid,
} from './utils/patternGenerator';

const TOOL_SLUG = 'shape-grid-copy-worksheet-generator';
const TOOL_TITLE = 'Shape Grid Copy Worksheet Generator';
const TOOL_SUBTITLE =
  'Customize grids, shapes, colors, helpers & multi-page packs';

const FORM_STORAGE_KEY = buildStorageKey(TOOL_SLUG, 1);

const MIN_COLS = 4;
const MAX_COLS = 8;
const MIN_ROWS = 3;
const MAX_ROWS = 6;
const MIN_PAGES = 1;
const MAX_PAGES = 6;

const VALID_DENSITIES = new Set<DensityLevel>(['easy', 'medium', 'challenge']);

interface WorksheetFormState extends Record<string, unknown> {
  title: string;
  instructions: string;
  paperSize: PaperSize;
  cols: number;
  rows: number;
  pageCount: number;
  shapeMode: ShapeMode;
  singleShape: ShapeKind;
  density: DensityLevel;
  showNameDate: boolean;
  showCoordinates: boolean;
  showTracingHints: boolean;
  showCenterDots: boolean;
  themeId: ThemeId;
  pages: WorksheetGrid[];
}

function buildDefaultFormState(): WorksheetFormState {
  return {
    title: 'Copy the Shapes into the Blank Grid',
    instructions: '',
    paperSize: 'letter',
    cols: 7,
    rows: 5,
    pageCount: 1,
    shapeMode: 'single',
    singleShape: 'diamond',
    density: 'medium',
    showNameDate: false,
    showCoordinates: false,
    showTracingHints: false,
    showCenterDots: false,
    themeId: 'ink-saver',
    pages: [createDefaultReferenceGrid()],
  };
}

const DEFAULT_FORM_STATE: WorksheetFormState = buildDefaultFormState();

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: WorksheetFormState
): WorksheetFormState {
  const title =
    typeof raw.title === 'string' ? raw.title.slice(0, 70) : defaults.title;
  const instructions =
    typeof raw.instructions === 'string'
      ? raw.instructions.slice(0, 100)
      : defaults.instructions;
  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;
  const cols = clampInt(raw.cols, MIN_COLS, MAX_COLS, defaults.cols);
  const rows = clampInt(raw.rows, MIN_ROWS, MAX_ROWS, defaults.rows);
  const pageCount = clampInt(
    raw.pageCount,
    MIN_PAGES,
    MAX_PAGES,
    defaults.pageCount
  );
  const shapeMode: ShapeMode =
    raw.shapeMode === 'single' || raw.shapeMode === 'mixed'
      ? raw.shapeMode
      : defaults.shapeMode;
  const singleShape: ShapeKind =
    typeof raw.singleShape === 'string' &&
    VALID_SHAPE_KINDS.has(raw.singleShape as ShapeKind)
      ? (raw.singleShape as ShapeKind)
      : defaults.singleShape;
  const density: DensityLevel =
    typeof raw.density === 'string' &&
    VALID_DENSITIES.has(raw.density as DensityLevel)
      ? (raw.density as DensityLevel)
      : defaults.density;
  const showNameDate =
    typeof raw.showNameDate === 'boolean'
      ? raw.showNameDate
      : defaults.showNameDate;
  const showCoordinates =
    typeof raw.showCoordinates === 'boolean'
      ? raw.showCoordinates
      : defaults.showCoordinates;
  const showTracingHints =
    typeof raw.showTracingHints === 'boolean'
      ? raw.showTracingHints
      : defaults.showTracingHints;
  const showCenterDots =
    typeof raw.showCenterDots === 'boolean'
      ? raw.showCenterDots
      : defaults.showCenterDots;
  const themeId: ThemeId =
    typeof raw.themeId === 'string' &&
    VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;

  const rawPages = Array.isArray(raw.pages) ? raw.pages : [];
  const pages: WorksheetGrid[] = Array.from({ length: pageCount }, (_, idx) => {
    const fallbackGrid =
      idx === 0 &&
      cols === 7 &&
      rows === 5 &&
      shapeMode === 'single' &&
      singleShape === 'diamond'
        ? createDefaultReferenceGrid()
        : generateBalancedGrid(
            rows,
            cols,
            shapeMode,
            singleShape,
            density,
            4201 + idx * 9973
          );
    return sanitizeGrid(rawPages[idx], rows, cols, fallbackGrid);
  });

  return {
    title,
    instructions,
    paperSize,
    cols,
    rows,
    pageCount,
    shapeMode,
    singleShape,
    density,
    showNameDate,
    showCoordinates,
    showTracingHints,
    showCenterDots,
    themeId,
    pages,
  };
}

function toSafeFilename(rawTitle: string): string {
  const slug = rawTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || TOOL_SLUG}.pdf`;
}

function MiniShapeGlyph({
  shape,
  active,
}: {
  shape: ShapeKind;
  active: boolean;
}) {
  const stroke = active ? '#FFFFFF' : '#334155';
  const fill = active ? '#FFFFFF' : '#475569';

  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="shrink-0"
    >
      {shape === 'diamond' ? (
        <polygon points="8,1.5 13,8 8,14.5 3,8" fill={fill} />
      ) : shape === 'circle' ? (
        <circle cx="8" cy="8" r="5.5" fill={fill} />
      ) : shape === 'triangle' ? (
        <polygon points="8,2 14,13.5 2,13.5" fill={fill} />
      ) : shape === 'square' ? (
        <rect x="2.8" y="2.8" width="10.4" height="10.4" rx="1.2" fill={fill} />
      ) : shape === 'heart' ? (
        <path
          d="M 8 13.8 C 2.5 10.2, 1.8 5.2, 4.8 3.2 C 6.4 2.2, 7.6 3.2, 8 4.4 C 8.4 3.2, 9.6 2.2, 11.2 3.2 C 14.2 5.2, 13.5 10.2, 8 13.8 Z"
          fill={fill}
        />
      ) : (
        <polygon
          points="8,1.6 9.8,5.7 14.2,6.1 10.9,9 11.9,13.4 8,11.1 4.1,13.4 5.1,9 1.8,6.1 6.2,5.7"
          fill={fill}
          stroke={stroke}
          strokeWidth="0.4"
        />
      )}
    </svg>
  );
}

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
}: ToggleRowProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 py-2 px-3 rounded-xl border border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
    >
      <div className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-slate-900 leading-tight">
          {label}
        </span>
        <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
          {description}
        </span>
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-slate-900' : 'bg-slate-200'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );

  const {
    title,
    instructions,
    paperSize,
    cols,
    rows,
    pageCount,
    shapeMode,
    singleShape,
    density,
    showNameDate,
    showCoordinates,
    showTracingHints,
    showCenterDots,
    themeId,
    pages,
  } = formState;

  // Ephemeral editor state (not persisted)
  const [brushMode, setBrushMode] = useState<BrushMode>('cycle');
  const [brushShape, setBrushShape] = useState<ShapeKind>('diamond');
  const [brushColorIndex, setBrushColorIndex] = useState<number>(0);

  const seedCounterRef = useRef<number>(Math.floor(Date.now() % 100000));

  const nextSeed = useCallback(() => {
    seedCounterRef.current = (seedCounterRef.current + 137) % 2147483647;
    return seedCounterRef.current;
  }, []);

  const updateFormField = useCallback(
    <K extends keyof WorksheetFormState>(
      field: K,
      value: WorksheetFormState[K]
    ) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  const [hostContext, setHostContext] =
    useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const isExportingRef = useRef(false);
  const activeExportRef = useRef<{
    requestId: string;
    filename: string;
    pageCount: number;
    paperLabel: string;
  } | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const afterPrintCleanupRef = useRef<(() => void) | null>(null);

  const clearExportPending = useCallback(() => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    if (exportRafRef.current !== null) {
      window.cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (afterPrintCleanupRef.current) {
      afterPrintCleanupRef.current();
      afterPrintCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  useEffect(() => {
    svgRefs.current.length = pageCount;
  }, [pageCount]);

  useEffect(() => {
    return () => {
      clearExportPending();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearExportPending]);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const finishExport = useCallback(
    (notice?: Omit<ToastNotice, 'id'>) => {
      clearExportPending();
      activeExportRef.current = null;
      isExportingRef.current = false;
      setIsExporting(false);
      if (notice) {
        showToast(notice);
      }
    },
    [clearExportPending, showToast]
  );

  useEffect(() => {
    return subscribeExportComplete((event) => {
      if (!isExportingRef.current) {
        return;
      }
      const active = activeExportRef.current;
      if (
        event.requestId &&
        active?.requestId &&
        event.requestId !== active.requestId
      ) {
        return;
      }

      if (event.status === 'error') {
        finishExport({
          tone: 'error',
          title: 'PDF export failed',
          detail:
            event.message ??
            'Unable to generate your vector PDF. Please try again.',
        });
        return;
      }

      if (event.status === 'cancelled') {
        finishExport(
          event.message
            ? {
                tone: 'info',
                title: 'Export cancelled',
                detail: event.message,
              }
            : undefined
        );
        return;
      }

      const pageWord = active?.pageCount === 1 ? 'page' : 'pages';
      finishExport({
        tone: 'success',
        title: 'Vector PDF downloaded',
        detail:
          event.message ??
          (active
            ? `${active.filename} · ${active.pageCount} ${pageWord} · ${active.paperLabel}`
            : 'Your vector PDF is ready.'),
      });
    });
  }, [finishExport]);

  const handleRegisterSvg = useCallback(
    (pageIndex: number, el: SVGSVGElement | null) => {
      svgRefs.current[pageIndex] = el;
    },
    []
  );

  // ==================== WORKSHEET PATTERN HANDLERS ====================

  const handleGridDimensionsChange = useCallback(
    (nextCols: number, nextRows: number) => {
      const clampedCols = Math.min(MAX_COLS, Math.max(MIN_COLS, nextCols));
      const clampedRows = Math.min(MAX_ROWS, Math.max(MIN_ROWS, nextRows));
      setFormState((prev) => {
        if (prev.cols === clampedCols && prev.rows === clampedRows) {
          return prev;
        }
        const seed = nextSeed();
        const nextPages = generateWorksheetPack(
          prev.pageCount,
          clampedRows,
          clampedCols,
          prev.shapeMode,
          prev.singleShape,
          prev.density,
          seed
        );
        return {
          ...prev,
          cols: clampedCols,
          rows: clampedRows,
          pages: nextPages,
        };
      });
    },
    [nextSeed, setFormState]
  );

  const handlePageCountChange = useCallback(
    (nextCount: number) => {
      const clamped = Math.min(MAX_PAGES, Math.max(MIN_PAGES, nextCount));
      setFormState((prev) => {
        if (prev.pageCount === clamped) {
          return prev;
        }
        const nextPages = prev.pages.slice(0, clamped);
        const baseSeed = nextSeed();
        while (nextPages.length < clamped) {
          nextPages.push(
            generateBalancedGrid(
              prev.rows,
              prev.cols,
              prev.shapeMode,
              prev.singleShape,
              prev.density,
              baseSeed + nextPages.length * 9973
            )
          );
        }
        return {
          ...prev,
          pageCount: clamped,
          pages: nextPages,
        };
      });
    },
    [nextSeed, setFormState]
  );

  const handleShapeModeChange = useCallback(
    (nextMode: ShapeMode) => {
      setFormState((prev) => {
        if (prev.shapeMode === nextMode) {
          return prev;
        }
        const nextPages = prev.pages.map((grid, idx) =>
          remapGridShapes(grid, nextMode, prev.singleShape, idx * 3)
        );
        return {
          ...prev,
          shapeMode: nextMode,
          pages: nextPages,
        };
      });
    },
    [setFormState]
  );

  const handleSingleShapeChange = useCallback(
    (nextShape: ShapeKind) => {
      setBrushShape(nextShape);
      setFormState((prev) => {
        const nextPages = prev.pages.map((grid) =>
          remapGridShapes(grid, 'single', nextShape)
        );
        return {
          ...prev,
          shapeMode: 'single',
          singleShape: nextShape,
          pages: nextPages,
        };
      });
    },
    [setFormState]
  );

  const handleDensityChange = useCallback(
    (nextDensity: DensityLevel) => {
      const seed = nextSeed();
      setFormState((prev) => {
        const nextPages = generateWorksheetPack(
          prev.pageCount,
          prev.rows,
          prev.cols,
          prev.shapeMode,
          prev.singleShape,
          nextDensity,
          seed
        );
        return {
          ...prev,
          density: nextDensity,
          pages: nextPages,
        };
      });
    },
    [nextSeed, setFormState]
  );

  const handleShufflePatterns = useCallback(() => {
    const seed = nextSeed();
    setFormState((prev) => ({
      ...prev,
      pages: generateWorksheetPack(
        prev.pageCount,
        prev.rows,
        prev.cols,
        prev.shapeMode,
        prev.singleShape,
        prev.density,
        seed
      ),
    }));
    showToast({
      tone: 'info',
      title: 'Fresh patterns generated',
      detail:
        pageCount === 1
          ? `Created a new ${cols} × ${rows} balanced shape layout.`
          : `Generated ${pageCount} unique ${cols} × ${rows} practice sheets.`,
    });
  }, [cols, nextSeed, pageCount, rows, setFormState, showToast]);

  const handleClearGrids = useCallback(() => {
    setFormState((prev) => ({
      ...prev,
      pages: Array.from({ length: prev.pageCount }, () =>
        createEmptyGrid(prev.rows, prev.cols)
      ),
    }));
    showToast({
      tone: 'info',
      title: pageCount === 1 ? 'Model grid cleared' : 'All model grids cleared',
      detail:
        'Click any cell in the top preview grid to place shapes, or click Shuffle.',
    });
  }, [pageCount, setFormState, showToast]);

  const handleCellClick = useCallback(
    (pageIndex: number, row: number, col: number) => {
      setFormState((prev) => {
        const currentPage = prev.pages[pageIndex];
        if (!currentPage || !currentPage[row]) {
          return prev;
        }
        const existing = currentPage[row][col];
        let nextCell = existing;

        if (brushMode === 'erase') {
          if (existing === null) return prev;
          nextCell = null;
        } else if (brushMode === 'paint') {
          const targetShape =
            prev.shapeMode === 'single' ? prev.singleShape : brushShape;
          if (
            existing &&
            existing.shape === targetShape &&
            existing.colorIndex === brushColorIndex
          ) {
            nextCell = null;
          } else {
            nextCell = {
              shape: targetShape,
              colorIndex: brushColorIndex,
            };
          }
        } else {
          // Cycle mode: empty -> place shape; filled -> cycle color -> clear after last swatch
          if (!existing) {
            const shapeToPlace =
              prev.shapeMode === 'single'
                ? prev.singleShape
                : SHAPE_OPTIONS[(row * prev.cols + col) % SHAPE_OPTIONS.length].id;
            const smartColor = (row * 3 + col * 2) % SWATCH_COUNT;
            nextCell = {
              shape: shapeToPlace,
              colorIndex: smartColor,
            };
          } else if (existing.colorIndex < SWATCH_COUNT - 1) {
            nextCell = {
              ...existing,
              colorIndex: existing.colorIndex + 1,
            };
          } else {
            nextCell = null;
          }
        }

        const nextPages = prev.pages.map((grid, pIdx) => {
          if (pIdx !== pageIndex) return grid;
          return grid.map((rArr, rIdx) => {
            if (rIdx !== row) return rArr;
            return rArr.map((cell, cIdx) => (cIdx === col ? nextCell : cell));
          });
        });

        return {
          ...prev,
          pages: nextPages,
        };
      });
    },
    [brushColorIndex, brushMode, brushShape, setFormState]
  );

  const handleCellErase = useCallback(
    (pageIndex: number, row: number, col: number) => {
      setFormState((prev) => {
        const existing = prev.pages[pageIndex]?.[row]?.[col] ?? null;
        if (existing === null) return prev;
        const nextPages = prev.pages.map((grid, pIdx) => {
          if (pIdx !== pageIndex) return grid;
          return grid.map((rArr, rIdx) => {
            if (rIdx !== row) return rArr;
            return rArr.map((cell, cIdx) => (cIdx === col ? null : cell));
          });
        });
        return {
          ...prev,
          pages: nextPages,
        };
      });
    },
    [setFormState]
  );

  const handleReset = useCallback(() => {
    setFormState(buildDefaultFormState());
    setBrushMode('cycle');
    setBrushShape('diamond');
    setBrushColorIndex(0);
    showToast({
      tone: 'info',
      title: 'Workspace reset',
      detail:
        'Restored default 7 × 5 diamond worksheet, US Letter paper, and Ink Saver theme.',
    });
  }, [setFormState, showToast]);

  const paper = PAPER_CONFIGS[paperSize];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const activePalette = THEME_PALETTES[themeId];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null
      ? devTierOverride
      : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const firstPageFilledCount = useMemo(
    () => (pages[0] ? countFilledCells(pages[0]) : 0),
    [pages]
  );

  const handleExport = () => {
    if (isExportingRef.current) {
      return;
    }

    const requestId = createExportRequestId();
    const filename = toSafeFilename(title);
    const activePaper = paper;
    const isProTheme = activeTheme.isPro;

    isExportingRef.current = true;
    setIsExporting(true);
    activeExportRef.current = {
      requestId,
      filename,
      pageCount,
      paperLabel: activePaper.shortLabel,
    };

    exportRafRef.current = window.requestAnimationFrame(() => {
      exportRafRef.current = window.requestAnimationFrame(() => {
        exportRafRef.current = null;
        if (
          !isExportingRef.current ||
          activeExportRef.current?.requestId !== requestId
        ) {
          return;
        }

        let result;
        try {
          const activeRefs = svgRefs.current.slice(0, pageCount);
          result = exportSvgStream(activeRefs, {
            pageSize: activePaper.id,
            widthPt: activePaper.widthPt,
            heightPt: activePaper.heightPt,
            filename,
            isProTheme,
            requestId,
          });
        } catch {
          finishExport({
            tone: 'error',
            title: 'PDF export failed',
            detail:
              'Unable to serialize vector sheets for export. Please try again.',
          });
          return;
        }

        if (
          !isExportingRef.current ||
          activeExportRef.current?.requestId !== requestId
        ) {
          return;
        }

        if (result.pageCount === 0) {
          finishExport({
            tone: 'error',
            title: 'No printable vector sheets found',
            detail: 'Unable to serialize SVG stream from the preview stage.',
          });
          return;
        }

        const sizeLabel = formatBytes(result.totalBytes);
        const proFlag = isProTheme ? 'Pro theme' : 'Free theme';
        const pageWord = result.pageCount === 1 ? 'page' : 'pages';

        const shouldUseDevPdfDownload =
          import.meta.env.DEV &&
          (result.mode === 'standalone' ||
            (result.mode === 'iframe' && !hasReceivedHostInit()));

        if (import.meta.env.DEV && shouldUseDevPdfDownload) {
          void (async () => {
            try {
              const { exportDevVectorPdf } = await import(
                './utils/devPdfExport'
              );
              const pdfResult = await exportDevVectorPdf(result.payload);
              if (
                !isExportingRef.current ||
                activeExportRef.current?.requestId !== requestId
              ) {
                return;
              }
              finishExport({
                tone: 'success',
                title: 'Vector PDF downloaded',
                detail: `${pdfResult.filename} · ${pdfResult.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${formatBytes(pdfResult.pdfBytes)}`,
              });
            } catch {
              if (
                !isExportingRef.current ||
                activeExportRef.current?.requestId !== requestId
              ) {
                return;
              }
              finishExport({
                tone: 'error',
                title: 'PDF export failed',
                detail:
                  'Unable to compile your vector PDF in dev mode. Please try again.',
              });
            }
          })();
          return;
        }

        if (result.mode === 'standalone') {
          const completeStandalone = () => {
            finishExport({
              tone: 'success',
              title: 'Vector SVG stream generated',
              detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${proFlag} · ${sizeLabel}`,
            });
          };

          const handleAfterPrint = () => {
            completeStandalone();
          };
          window.addEventListener('afterprint', handleAfterPrint, {
            once: true,
          });
          afterPrintCleanupRef.current = () => {
            window.removeEventListener('afterprint', handleAfterPrint);
          };

          if (typeof window.print === 'function') {
            window.print();
          }

          exportTimerRef.current = window.setTimeout(() => {
            completeStandalone();
          }, 500);
          return;
        }

        const bridgeTitle =
          result.mode === 'iframe'
            ? 'Sent to PrintReady host'
            : result.mode === 'android'
              ? 'Sent to Android print bridge'
              : 'Sent to iOS print bridge';

        exportTimerRef.current = window.setTimeout(() => {
          finishExport({
            tone: 'info',
            title: bridgeTitle,
            detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${sizeLabel}`,
          });
        }, EXPORT_FALLBACK_TIMEOUT_MS);
      });
    });
  };

  const headerActions = (
    <>
      <span className="text-xs font-medium text-slate-500 sm:hidden">
        Paper Size
      </span>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {showDevTierToggle ? (
          <div
            role="group"
            aria-label="Simulate host tier"
            className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
          >
            {(['free', 'pro'] as const).map((tierValue) => {
              const active = effectiveTier === tierValue;
              return (
                <button
                  key={tierValue}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDevTierOverride(tierValue)}
                  className={`min-h-[28px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tierValue}
                </button>
              );
            })}
          </div>
        ) : null}

        <div
          role="group"
          aria-label="Paper size"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
        >
          {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
            const cfg = PAPER_CONFIGS[sizeKey];
            const isSelected = paperSize === sizeKey;
            return (
              <button
                key={sizeKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('paperSize', sizeKey)}
                className={`min-h-[28px] sm:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cfg.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const primaryAction = (
    <button
      type="button"
      onClick={handleExport}
      disabled={isExporting}
      aria-busy={isExporting}
      className="w-full lg:w-auto lg:min-w-[204px] min-h-[42px] lg:min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 disabled:bg-slate-900/75 disabled:text-white/90 disabled:hover:bg-slate-900/75 disabled:cursor-not-allowed shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {isExporting ? (
        <Loader2
          className="w-4 h-4 text-slate-200 shrink-0 animate-spin"
          aria-hidden="true"
        />
      ) : showProLock ? (
        <Lock
          className="w-4 h-4 text-slate-300 shrink-0"
          aria-hidden="true"
        />
      ) : (
        <Download
          className="w-4 h-4 text-slate-200 shrink-0"
          aria-hidden="true"
        />
      )}
      <span className="truncate">
        {isExporting ? 'Generating PDF...' : 'Download Vector PDF'}
      </span>
    </button>
  );

  const controls = (
    <>
      {/* 1. Sheet Header & Grid */}
      <section aria-labelledby="section-header-grid" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="section-header-grid"
            className="text-xs font-semibold text-slate-900"
          >
            1. Sheet Header &amp; Grid
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1 py-0.5"
          >
            Reset
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="worksheet-title"
              className="text-xs font-medium text-slate-700"
            >
              Worksheet Title
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {title.length}/70
            </span>
          </div>
          <input
            id="worksheet-title"
            type="text"
            value={title}
            maxLength={70}
            onChange={(e) => updateFormField('title', e.target.value)}
            placeholder="Copy the Shapes into the Blank Grid"
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="worksheet-instructions"
              className="text-xs font-medium text-slate-700"
            >
              Instructions (Optional)
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {instructions.length}/100
            </span>
          </div>
          <input
            id="worksheet-instructions"
            type="text"
            value={instructions}
            maxLength={100}
            onChange={(e) => updateFormField('instructions', e.target.value)}
            placeholder="Draw each shape in the matching square below."
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        {/* Grid Size Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">Grid Size</span>
            <span className="text-[11px] text-slate-500 font-tabular">
              {cols} cols × {rows} rows
            </span>
          </div>

          <div
            role="group"
            aria-label="Grid size presets"
            className="grid grid-cols-5 gap-1.5"
          >
            {GRID_PRESETS.map((preset) => {
              const active = cols === preset.cols && rows === preset.rows;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    handleGridDimensionsChange(preset.cols, preset.rows)
                  }
                  className={`min-h-[34px] px-1.5 py-1.5 rounded-lg text-xs font-medium font-tabular whitespace-nowrap border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Fine-tune Columns & Rows */}
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <div className="space-y-1">
              <label
                htmlFor="grid-cols"
                className="block text-[11px] font-medium text-slate-600"
              >
                Columns (4–8)
              </label>
              <select
                id="grid-cols"
                value={cols}
                onChange={(e) =>
                  handleGridDimensionsChange(Number(e.target.value), rows)
                }
                className="w-full min-h-[38px] px-2.5 py-1.5 text-base lg:text-sm font-tabular text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors cursor-pointer"
              >
                {[4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} columns
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="grid-rows"
                className="block text-[11px] font-medium text-slate-600"
              >
                Rows (3–6)
              </label>
              <select
                id="grid-rows"
                value={rows}
                onChange={(e) =>
                  handleGridDimensionsChange(cols, Number(e.target.value))
                }
                className="w-full min-h-[38px] px-2.5 py-1.5 text-base lg:text-sm font-tabular text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors cursor-pointer"
              >
                {[3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} rows
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Multi-Page Pack Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">
              Practice Pack Pages
            </span>
            <span className="text-[11px] text-slate-500 font-tabular">
              {pageCount === 1 ? '1 sheet' : `${pageCount} unique sheets`}
            </span>
          </div>
          <div
            role="group"
            aria-label="Number of worksheet pages"
            className="grid grid-cols-6 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {[1, 2, 3, 4, 5, 6].map((count) => {
              const active = pageCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handlePageCountChange(count)}
                  className={`min-h-[32px] py-1 rounded-lg text-xs font-semibold font-tabular transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 2. Shapes & Pattern Editor */}
      <section aria-labelledby="section-shapes" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="section-shapes"
            className="text-xs font-semibold text-slate-900"
          >
            2. Shapes &amp; Pattern Editor
          </h2>
          <span className="text-[11px] text-slate-500 font-tabular whitespace-nowrap">
            {firstPageFilledCount}/{cols * rows} filled
          </span>
        </div>

        {/* Single vs Mixed Mode */}
        <div
          role="group"
          aria-label="Shape mode"
          className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
        >
          {(
            [
              { id: 'single', label: 'Single Shape' },
              { id: 'mixed', label: 'Mixed Shapes' },
            ] as const
          ).map((mode) => {
            const active = shapeMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleShapeModeChange(mode.id)}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  active
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* 6 Shape Selector */}
        {shapeMode === 'single' ? (
          <div
            role="group"
            aria-label="Worksheet shape"
            className="grid grid-cols-3 gap-1.5"
          >
            {SHAPE_OPTIONS.map((option) => {
              const active = singleShape === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSingleShapeChange(option.id)}
                  className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <MiniShapeGlyph shape={option.id} active={active} />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Density Presets */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">
            Pattern Density
          </span>
          <div
            role="group"
            aria-label="Pattern density"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {DENSITY_OPTIONS.map((opt) => {
              const active = density === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleDensityChange(opt.id)}
                  className={`min-h-[32px] px-2 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Pattern Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleShufflePatterns}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold hover:bg-slate-50 hover:border-slate-400 active:bg-slate-100 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{pageCount > 1 ? 'Shuffle All' : 'Shuffle Pattern'}</span>
          </button>

          <button
            type="button"
            onClick={handleClearGrids}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-slate-700 text-xs font-medium hover:bg-slate-100 hover:text-slate-900 hover:border-slate-300 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{pageCount > 1 ? 'Clear All' : 'Clear Grid'}</span>
          </button>
        </div>

        {/* Click-to-Edit Brush Controls */}
        <div className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/90 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Click-to-Edit Cells
            </span>
            <span className="text-[11px] text-slate-500 whitespace-nowrap">
              Right-click erases
            </span>
          </div>

          <div
            role="group"
            aria-label="Cell click edit mode"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-200/60 rounded-lg"
          >
            {(
              [
                { id: 'cycle', label: 'Cycle', icon: RefreshCw },
                { id: 'paint', label: 'Paint', icon: Paintbrush },
                { id: 'erase', label: 'Erase', icon: Eraser },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = brushMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBrushMode(id)}
                  className={`min-h-[30px] px-2 py-1 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {brushMode === 'paint' ? (
            <div className="space-y-2.5 pt-0.5">
              {shapeMode === 'mixed' ? (
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-600">
                    Brush Shape
                  </span>
                  <div className="grid grid-cols-6 gap-1">
                    {SHAPE_OPTIONS.map((option) => {
                      const active = brushShape === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          title={option.label}
                          aria-label={`Paint ${option.label}`}
                          aria-pressed={active}
                          onClick={() => setBrushShape(option.id)}
                          className={`min-h-[32px] rounded-lg border flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                            active
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <MiniShapeGlyph shape={option.id} active={active} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600">
                    Brush Color
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {activePalette.swatches[brushColorIndex]?.name}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {activePalette.swatches.map((swatch, idx) => {
                    const active = brushColorIndex === idx;
                    return (
                      <button
                        key={swatch.name}
                        type="button"
                        title={swatch.name}
                        aria-label={`Select ${swatch.name}`}
                        aria-pressed={active}
                        onClick={() => setBrushColorIndex(idx)}
                        className={`h-7 rounded-lg overflow-hidden transition-transform cursor-pointer flex items-center justify-center focus-visible:outline-2 focus-visible:outline-slate-900 ${
                          active
                            ? 'ring-2 ring-slate-900 ring-offset-1 scale-105'
                            : 'ring-1 ring-slate-900/15 hover:scale-105'
                        }`}
                      >
                        <svg
                          viewBox="0 0 28 28"
                          className="w-full h-full block"
                          aria-hidden="true"
                        >
                          <rect
                            x={0}
                            y={0}
                            width={28}
                            height={28}
                            fill={swatch.fill}
                            stroke={
                              swatch.stroke !== 'none' ? swatch.stroke : 'none'
                            }
                            strokeWidth={swatch.stroke !== 'none' ? 3 : 0}
                          />
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {brushMode === 'cycle'
                ? 'Click any cell on the top model grid to place a shape or cycle through colors.'
                : 'Click any filled cell on the top model grid to erase it.'}
            </p>
          )}
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 3. Practice Helpers */}
      <section aria-labelledby="section-helpers" className="space-y-2.5">
        <h2
          id="section-helpers"
          className="text-xs font-semibold text-slate-900"
        >
          3. Practice Helpers
        </h2>

        <div className="space-y-2">
          <ToggleRow
            id="toggle-name-date"
            label="Name & Date Line"
            description="Add classroom student name and date fields at top"
            checked={showNameDate}
            onChange={(val) => updateFormField('showNameDate', val)}
          />
          <ToggleRow
            id="toggle-coordinates"
            label="Row & Column Labels"
            description="Show A–H and 1–6 coordinates along both grids"
            checked={showCoordinates}
            onChange={(val) => updateFormField('showCoordinates', val)}
          />
          <ToggleRow
            id="toggle-tracing"
            label="Faint Tracing Hints"
            description="Show light dashed shape outlines in the blank grid"
            checked={showTracingHints}
            onChange={(val) => updateFormField('showTracingHints', val)}
          />
          <ToggleRow
            id="toggle-center-dots"
            label="Center Dot Guides"
            description="Place subtle centering dots inside empty cells"
            checked={showCenterDots}
            onChange={(val) => updateFormField('showCenterDots', val)}
          />
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 4. Print Themes */}
      <section aria-labelledby="section-theme" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="section-theme"
            className="text-xs font-semibold text-slate-900"
          >
            4. Print Themes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Live preview
          </span>
        </div>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2.5">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full p-3 rounded-xl border-2 text-left transition-colors flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                <div
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <div className="flex items-center gap-1">
                    {option.swatchClasses.map((bgClass, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-5 rounded-xs border border-slate-900/15 block ${bgClass}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const proNotice = showProLock ? (
    <div className="bg-amber-50/90 border-b border-amber-200/90 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-950">
      <Lock
        className="w-3.5 h-3.5 text-amber-700 shrink-0"
        aria-hidden="true"
      />
      <p className="leading-snug min-w-0">
        <span className="font-semibold">Pro Theme</span>
        <span aria-hidden="true" className="mx-1.5 text-amber-400">
          ·
        </span>
        <span>Free to preview, Pro required to download.</span>
      </p>
    </div>
  ) : undefined;

  const printGuide = (
    <section
      aria-labelledby="print-guide-heading"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 text-xs text-slate-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <h2
          id="print-guide-heading"
          className="text-sm font-semibold text-slate-900"
        >
          Print &amp; Classroom Guide
        </h2>
        <span className="text-[11px] text-slate-500 font-tabular">
          Recommended · 24–28 lb (90–105 gsm) paper or dry-erase sleeves
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 leading-relaxed">
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            1. Print at 100% / Actual Size
          </strong>
          Select &ldquo;Actual Size&rdquo; in your PDF viewer so every grid cell
          stays perfectly square and both grids align cleanly within the 36 pt
          safe margin.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            2. Reusable Dry-Erase Practice
          </strong>
          Slip printed sheets into clear page protectors or laminate them so
          children can practice repeatedly with colored dry-erase markers or
          pattern tokens.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            3. Scaffold Difficulty by Age
          </strong>
          Start younger learners with 4 × 4 grids and Faint Tracing Hints, then
          step up to 7 × 5 or 8 × 6 Mixed Shapes with Row &amp; Column Labels.
        </div>
      </div>
    </section>
  );

  return (
    <WorkspaceLayout
      toolTitle={TOOL_TITLE}
      toolSubtitle={TOOL_SUBTITLE}
      paper={paper}
      pageCount={pageCount}
      controls={controls}
      headerActions={headerActions}
      primaryAction={primaryAction}
      proNotice={proNotice}
      printGuide={printGuide}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <ShapeGridCanvas
          title={title}
          instructions={instructions}
          paper={paper}
          cols={cols}
          rows={rows}
          pages={pages}
          shapeMode={shapeMode}
          singleShape={singleShape}
          showNameDate={showNameDate}
          showCoordinates={showCoordinates}
          showTracingHints={showTracingHints}
          showCenterDots={showCenterDots}
          themeId={themeId}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
          onCellClick={handleCellClick}
          onCellErase={handleCellErase}
        />
      )}
    />
  );
}
