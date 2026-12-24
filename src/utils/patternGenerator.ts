import type {
  DensityLevel,
  GridCellValue,
  ShapeKind,
  ShapeMode,
  ThemeId,
  ThemeOption,
  WorksheetGrid,
} from '../types/print';

export interface ShapeOption {
  id: ShapeKind;
  label: string;
}

export const SHAPE_OPTIONS: ShapeOption[] = [
  { id: 'diamond', label: 'Diamond' },
  { id: 'circle', label: 'Circle' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'square', label: 'Square' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Star' },
];

export const VALID_SHAPE_KINDS = new Set<ShapeKind>(
  SHAPE_OPTIONS.map((option) => option.id)
);

export const GRID_PRESETS = [
  { label: '4 × 4', cols: 4, rows: 4 },
  { label: '5 × 4', cols: 5, rows: 4 },
  { label: '6 × 5', cols: 6, rows: 5 },
  { label: '7 × 5', cols: 7, rows: 5 },
  { label: '8 × 6', cols: 8, rows: 6 },
] as const;

export const DENSITY_OPTIONS: {
  id: DensityLevel;
  label: string;
  ratio: number;
}[] = [
  { id: 'easy', label: 'Easy', ratio: 0.32 },
  { id: 'medium', label: 'Medium', ratio: 0.48 },
  { id: 'challenge', label: 'Challenge', ratio: 0.64 },
];

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'ink-saver',
    name: 'Ink Saver',
    description: 'Low-ink black & grayscale crisp outlines',
    isPro: false,
    swatchClasses: ['bg-[#FFFFFF]', 'bg-[#CBD5E1]', 'bg-[#111111]'],
  },
  {
    id: 'classic-studio',
    name: 'Classic Studio',
    description: 'Refined muted 7-color classroom palette',
    isPro: true,
    swatchClasses: ['bg-[#45A89B]', 'bg-[#EAB139]', 'bg-[#6F2622]'],
  },
  {
    id: 'bright-playroom',
    name: 'Bright Playroom',
    description: 'Cheerful primary Montessori tile colors',
    isPro: true,
    swatchClasses: ['bg-[#E53935]', 'bg-[#FBC02D]', 'bg-[#1E88E5]'],
  },
  {
    id: 'soft-pastel',
    name: 'Soft Pastel',
    description: 'Gentle low-glare tones on warm ivory',
    isPro: true,
    swatchClasses: ['bg-[#86B89A]', 'bg-[#E8C56B]', 'bg-[#D98A96]'],
  },
];

export const VALID_THEME_IDS = new Set<ThemeId>(
  THEME_OPTIONS.map((option) => option.id)
);

export interface ThemeSwatchSpec {
  name: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

export interface WorksheetThemePalette {
  pageFill: string;
  cellFill: string;
  gridStroke: string;
  gridOuterStroke: string;
  headingFill: string;
  subtitleFill: string;
  mutedTextFill: string;
  coordTextFill: string;
  ruleStroke: string;
  tracingStroke: string;
  centerDotFill: string;
  swatches: ThemeSwatchSpec[];
}

export const THEME_PALETTES: Record<ThemeId, WorksheetThemePalette> = {
  'ink-saver': {
    pageFill: '#FFFFFF',
    cellFill: '#FFFFFF',
    gridStroke: '#222222',
    gridOuterStroke: '#111111',
    headingFill: '#111111',
    subtitleFill: '#4A4A4A',
    mutedTextFill: '#666666',
    coordTextFill: '#525252',
    ruleStroke: '#333333',
    tracingStroke: '#B8B8B8',
    centerDotFill: '#C4C4C4',
    swatches: [
      { name: 'Outline White', fill: '#FFFFFF', stroke: '#111111', strokeWidth: 1.4 },
      { name: 'Charcoal', fill: '#1F2937', stroke: '#111111', strokeWidth: 1 },
      { name: 'Light Tint', fill: '#E5E7EB', stroke: '#111111', strokeWidth: 1.2 },
      { name: 'Slate Gray', fill: '#6B7280', stroke: '#111111', strokeWidth: 1 },
      { name: 'Silver', fill: '#CBD5E1', stroke: '#111111', strokeWidth: 1.2 },
      { name: 'Dark Slate', fill: '#374151', stroke: '#111111', strokeWidth: 1 },
      { name: 'Mist White', fill: '#F8FAFC', stroke: '#111111', strokeWidth: 1.4 },
    ],
  },
  'classic-studio': {
    pageFill: '#FFFFFF',
    cellFill: '#FFFFFF',
    gridStroke: '#2B2B2B',
    gridOuterStroke: '#1A1A1A',
    headingFill: '#1A1A1A',
    subtitleFill: '#4B5563',
    mutedTextFill: '#6B7280',
    coordTextFill: '#64748B',
    ruleStroke: '#334155',
    tracingStroke: '#CBD5E1',
    centerDotFill: '#CBD5E1',
    swatches: [
      { name: 'Teal', fill: '#45A89B', stroke: 'none', strokeWidth: 0 },
      { name: 'Burgundy', fill: '#6F2622', stroke: 'none', strokeWidth: 0 },
      { name: 'Mustard Gold', fill: '#EAB139', stroke: 'none', strokeWidth: 0 },
      { name: 'Lavender', fill: '#9B7BB1', stroke: 'none', strokeWidth: 0 },
      { name: 'Sky Blue', fill: '#5A96C8', stroke: 'none', strokeWidth: 0 },
      { name: 'Fresh Lime', fill: '#7FB842', stroke: 'none', strokeWidth: 0 },
      { name: 'Warm Coral', fill: '#EB8A5A', stroke: 'none', strokeWidth: 0 },
    ],
  },
  'bright-playroom': {
    pageFill: '#FFFFFF',
    cellFill: '#FFFFFF',
    gridStroke: '#1E293B',
    gridOuterStroke: '#0F172A',
    headingFill: '#0F172A',
    subtitleFill: '#475569',
    mutedTextFill: '#64748B',
    coordTextFill: '#64748B',
    ruleStroke: '#334155',
    tracingStroke: '#CBD5E1',
    centerDotFill: '#CBD5E1',
    swatches: [
      { name: 'Crimson', fill: '#E53935', stroke: 'none', strokeWidth: 0 },
      { name: 'Sunny Yellow', fill: '#FBC02D', stroke: 'none', strokeWidth: 0 },
      { name: 'Emerald', fill: '#43A047', stroke: 'none', strokeWidth: 0 },
      { name: 'Cobalt Blue', fill: '#1E88E5', stroke: 'none', strokeWidth: 0 },
      { name: 'Berry Pink', fill: '#EC407A', stroke: 'none', strokeWidth: 0 },
      { name: 'Vivid Purple', fill: '#8E24AA', stroke: 'none', strokeWidth: 0 },
      { name: 'Tangerine', fill: '#FB8C00', stroke: 'none', strokeWidth: 0 },
    ],
  },
  'soft-pastel': {
    pageFill: '#FFFDF9',
    cellFill: '#FFFFFF',
    gridStroke: '#475569',
    gridOuterStroke: '#334155',
    headingFill: '#1E293B',
    subtitleFill: '#64748B',
    mutedTextFill: '#788496',
    coordTextFill: '#64748B',
    ruleStroke: '#64748B',
    tracingStroke: '#CBD5E1',
    centerDotFill: '#D4DBE4',
    swatches: [
      { name: 'Sage', fill: '#86B89A', stroke: 'none', strokeWidth: 0 },
      { name: 'Dusty Rose', fill: '#D98A96', stroke: 'none', strokeWidth: 0 },
      { name: 'Buttercream', fill: '#E8C56B', stroke: 'none', strokeWidth: 0 },
      { name: 'Periwinkle', fill: '#8BA3D4', stroke: 'none', strokeWidth: 0 },
      { name: 'Peach', fill: '#E5A184', stroke: 'none', strokeWidth: 0 },
      { name: 'Lilac', fill: '#B39BC8', stroke: 'none', strokeWidth: 0 },
      { name: 'Mist Aqua', fill: '#7BBCC4', stroke: 'none', strokeWidth: 0 },
    ],
  },
};

export const SWATCH_COUNT = 7;

/**
 * Curated default 7×5 diamond layout matching the balanced visual rhythm of the reference worksheet.
 * 17 filled cells out of 35 (~48.6%), evenly distributed with no orthogonal color repeats.
 */
const DEFAULT_7X5_INDICES: (number | null)[][] = [
  [null, 0, 1, null, 2, null, 3],
  [4, null, null, 5, null, 6, null],
  [null, 1, 2, null, 0, null, 4],
  [5, null, 3, 6, null, 1, null],
  [null, 2, null, 4, 5, null, 6],
];

export function createDefaultReferenceGrid(): WorksheetGrid {
  return DEFAULT_7X5_INDICES.map((row) =>
    row.map((colorIndex) =>
      colorIndex === null ? null : { shape: 'diamond', colorIndex }
    )
  );
}

export function createEmptyGrid(rows: number, cols: number): WorksheetGrid {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDensityRatio(density: DensityLevel): number {
  const found = DENSITY_OPTIONS.find((item) => item.id === density);
  return found ? found.ratio : 0.48;
}

/**
 * Generates a balanced spatial worksheet grid where every row and column contains
 * at least one shape and neighboring cells avoid identical colors or shapes.
 */
export function generateBalancedGrid(
  rows: number,
  cols: number,
  shapeMode: ShapeMode,
  singleShape: ShapeKind,
  density: DensityLevel,
  seed: number
): WorksheetGrid {
  const rand = createMulberry32(seed);
  const totalCells = rows * cols;
  const minCount = Math.max(rows, cols);
  const targetCount = Math.min(
    totalCells - Math.max(2, Math.floor(totalCells * 0.15)),
    Math.max(minCount, Math.round(totalCells * getDensityRatio(density)))
  );

  const selected: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false)
  );
  const rowCounts = Array.from({ length: rows }, () => 0);
  const colCounts = Array.from({ length: cols }, () => 0);

  let placed = 0;

  const markCell = (r: number, c: number) => {
    if (!selected[r][c]) {
      selected[r][c] = true;
      rowCounts[r] += 1;
      colCounts[c] += 1;
      placed += 1;
    }
  };

  // Phase 1: Ensure every row gets at least one shape, favoring under-filled columns
  for (let r = 0; r < rows; r += 1) {
    let bestCol = 0;
    let bestScore = Infinity;
    for (let c = 0; c < cols; c += 1) {
      const score = colCounts[c] * 2 + rand();
      if (score < bestScore) {
        bestScore = score;
        bestCol = c;
      }
    }
    markCell(r, bestCol);
  }

  // Phase 2: Ensure every column has at least one shape
  for (let c = 0; c < cols; c += 1) {
    if (colCounts[c] > 0) continue;
    let bestRow = 0;
    let bestScore = Infinity;
    for (let r = 0; r < rows; r += 1) {
      const score = rowCounts[r] * 2 + rand();
      if (score < bestScore) {
        bestScore = score;
        bestRow = r;
      }
    }
    markCell(bestRow, c);
  }

  // Phase 3: Fill remaining target cells while discouraging heavy clumping
  while (placed < targetCount) {
    let bestR = -1;
    let bestC = -1;
    let bestScore = Infinity;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (selected[r][c]) continue;
        let orthogonalNeighbors = 0;
        if (r > 0 && selected[r - 1][c]) orthogonalNeighbors += 1;
        if (r < rows - 1 && selected[r + 1][c]) orthogonalNeighbors += 1;
        if (c > 0 && selected[r][c - 1]) orthogonalNeighbors += 1;
        if (c < cols - 1 && selected[r][c + 1]) orthogonalNeighbors += 1;

        const score =
          rowCounts[r] * 1.4 +
          colCounts[c] * 1.4 +
          orthogonalNeighbors * 1.15 +
          rand() * 2.2;

        if (score < bestScore) {
          bestScore = score;
          bestR = r;
          bestC = c;
        }
      }
    }

    if (bestR === -1 || bestC === -1) break;
    markCell(bestR, bestC);
  }

  // Phase 4: Assign shapes and balanced colors avoiding orthogonal duplicates
  const grid: WorksheetGrid = createEmptyGrid(rows, cols);
  const colorUsage = Array.from({ length: SWATCH_COUNT }, () => 0);
  const shapeUsage = Array.from({ length: SHAPE_OPTIONS.length }, () => 0);

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!selected[r][c]) continue;

      const forbiddenColors = new Set<number>();
      const forbiddenShapes = new Set<ShapeKind>();

      const neighbors = [
        r > 0 ? grid[r - 1][c] : null,
        c > 0 ? grid[r][c - 1] : null,
      ];

      for (const n of neighbors) {
        if (n) {
          forbiddenColors.add(n.colorIndex);
          forbiddenShapes.add(n.shape);
        }
      }

      // Pick balanced color index
      let bestColor = 0;
      let bestColorScore = Infinity;
      for (let idx = 0; idx < SWATCH_COUNT; idx += 1) {
        const penalty = forbiddenColors.has(idx) ? 10 : 0;
        const score = colorUsage[idx] * 2.5 + penalty + rand();
        if (score < bestColorScore) {
          bestColorScore = score;
          bestColor = idx;
        }
      }
      colorUsage[bestColor] += 1;

      // Pick shape
      let chosenShape: ShapeKind = singleShape;
      if (shapeMode === 'mixed') {
        let bestShapeIdx = 0;
        let bestShapeScore = Infinity;
        for (let idx = 0; idx < SHAPE_OPTIONS.length; idx += 1) {
          const candidate = SHAPE_OPTIONS[idx].id;
          const penalty = forbiddenShapes.has(candidate) ? 8 : 0;
          const score = shapeUsage[idx] * 2.2 + penalty + rand();
          if (score < bestShapeScore) {
            bestShapeScore = score;
            bestShapeIdx = idx;
          }
        }
        shapeUsage[bestShapeIdx] += 1;
        chosenShape = SHAPE_OPTIONS[bestShapeIdx].id;
      }

      grid[r][c] = {
        shape: chosenShape,
        colorIndex: bestColor,
      };
    }
  }

  return grid;
}

/**
 * Generates an array of `pageCount` unique balanced grids.
 */
export function generateWorksheetPack(
  pageCount: number,
  rows: number,
  cols: number,
  shapeMode: ShapeMode,
  singleShape: ShapeKind,
  density: DensityLevel,
  baseSeed: number
): WorksheetGrid[] {
  return Array.from({ length: pageCount }, (_, index) =>
    generateBalancedGrid(
      rows,
      cols,
      shapeMode,
      singleShape,
      density,
      baseSeed + index * 9973
    )
  );
}

/**
 * Preserves existing filled positions and color indices while switching between
 * single shape and mixed shapes modes.
 */
export function remapGridShapes(
  grid: WorksheetGrid,
  shapeMode: ShapeMode,
  singleShape: ShapeKind,
  seedOffset = 0
): WorksheetGrid {
  let counter = seedOffset;
  return grid.map((row, r) =>
    row.map((cell, c) => {
      if (!cell) return null;
      if (shapeMode === 'single') {
        return { ...cell, shape: singleShape };
      }
      const nextShape =
        SHAPE_OPTIONS[(counter + r * 2 + c) % SHAPE_OPTIONS.length].id;
      counter += 1;
      return { ...cell, shape: nextShape };
    })
  );
}

export function countFilledCells(grid: WorksheetGrid): number {
  let count = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell) count += 1;
    }
  }
  return count;
}

export function sanitizeGrid(
  rawGrid: unknown,
  rows: number,
  cols: number,
  fallback: WorksheetGrid
): WorksheetGrid {
  if (!Array.isArray(rawGrid) || rawGrid.length !== rows) {
    return fallback;
  }

  const parsed: WorksheetGrid = [];
  for (let r = 0; r < rows; r += 1) {
    const rawRow = rawGrid[r];
    if (!Array.isArray(rawRow) || rawRow.length !== cols) {
      return fallback;
    }
    const cleanRow: (GridCellValue | null)[] = [];
    for (let c = 0; c < cols; c += 1) {
      const rawCell = rawRow[c];
      if (rawCell === null) {
        cleanRow.push(null);
      } else if (rawCell && typeof rawCell === 'object') {
        const candidate = rawCell as Record<string, unknown>;
        const shape: ShapeKind =
          typeof candidate.shape === 'string' &&
          VALID_SHAPE_KINDS.has(candidate.shape as ShapeKind)
            ? (candidate.shape as ShapeKind)
            : 'diamond';
        const colorIndex =
          typeof candidate.colorIndex === 'number' &&
          Number.isInteger(candidate.colorIndex) &&
          candidate.colorIndex >= 0 &&
          candidate.colorIndex < SWATCH_COUNT
            ? candidate.colorIndex
            : 0;
        cleanRow.push({ shape, colorIndex });
      } else {
        cleanRow.push(null);
      }
    }
    parsed.push(cleanRow);
  }

  return parsed;
}
