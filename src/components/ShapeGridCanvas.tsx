import React from 'react';
import type {
  HostTier,
  PaperConfig,
  ShapeKind,
  ShapeMode,
  ThemeId,
  WorksheetGrid,
} from '../types/print';
import {
  SHAPE_OPTIONS,
  THEME_OPTIONS,
  THEME_PALETTES,
} from '../utils/patternGenerator';

const COLUMN_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

function clampText(text: string, maxChars: number): string {
  const cleaned = text.trim();
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  return `${cleaned.slice(0, maxChars - 1).trimEnd()}…`;
}

function buildStarPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return points.join(' ');
}

function buildHeartPath(cx: number, cy: number, size: number): string {
  // Smooth symmetric vector heart centered at (cx, cy), pure cubic Beziers for svg2pdf.js fidelity
  const s = size;
  const topDipY = cy - s * 0.34;
  const topPeakY = cy - s * 0.92;
  const bottomY = cy + s * 0.88;

  return [
    `M ${cx.toFixed(2)} ${bottomY.toFixed(2)}`,
    `C ${(cx - s * 0.96).toFixed(2)} ${(cy + s * 0.28).toFixed(2)}, ${(cx - s * 1.02).toFixed(2)} ${(cy - s * 0.62).toFixed(2)}, ${(cx - s * 0.5).toFixed(2)} ${topPeakY.toFixed(2)}`,
    `C ${(cx - s * 0.16).toFixed(2)} ${(cy - s * 0.98).toFixed(2)}, ${cx.toFixed(2)} ${(cy - s * 0.64).toFixed(2)}, ${cx.toFixed(2)} ${topDipY.toFixed(2)}`,
    `C ${cx.toFixed(2)} ${(cy - s * 0.64).toFixed(2)}, ${(cx + s * 0.16).toFixed(2)} ${(cy - s * 0.98).toFixed(2)}, ${(cx + s * 0.5).toFixed(2)} ${topPeakY.toFixed(2)}`,
    `C ${(cx + s * 1.02).toFixed(2)} ${(cy - s * 0.62).toFixed(2)}, ${(cx + s * 0.96).toFixed(2)} ${(cy + s * 0.28).toFixed(2)}, ${cx.toFixed(2)} ${bottomY.toFixed(2)}`,
    'Z',
  ].join(' ');
}

interface VectorShapeProps {
  shape: ShapeKind;
  cx: number;
  cy: number;
  cellSize: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
}

function renderVectorShape({
  shape,
  cx,
  cy,
  cellSize,
  fill,
  stroke,
  strokeWidth,
  strokeDasharray,
}: VectorShapeProps) {
  const commonStroke =
    stroke !== 'none' && strokeWidth > 0
      ? {
          stroke,
          strokeWidth,
          strokeLinejoin: 'round' as const,
          strokeLinecap: 'round' as const,
          ...(strokeDasharray ? { strokeDasharray } : {}),
        }
      : { stroke: 'none' };

  switch (shape) {
    case 'diamond': {
      // Classic tall rhombus proportions matching the reference worksheet
      const rx = cellSize * 0.27;
      const ry = cellSize * 0.37;
      const pts = [
        `${cx.toFixed(2)},${(cy - ry).toFixed(2)}`,
        `${(cx + rx).toFixed(2)},${cy.toFixed(2)}`,
        `${cx.toFixed(2)},${(cy + ry).toFixed(2)}`,
        `${(cx - rx).toFixed(2)},${cy.toFixed(2)}`,
      ].join(' ');
      return (
        <polygon
          points={pts}
          fill={fill}
          pointerEvents="none"
          {...commonStroke}
        />
      );
    }
    case 'circle': {
      const r = cellSize * 0.32;
      return (
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={fill}
          pointerEvents="none"
          {...commonStroke}
        />
      );
    }
    case 'triangle': {
      const halfW = cellSize * 0.34;
      const topY = cy - cellSize * 0.33;
      const baseY = cy + cellSize * 0.28;
      const pts = [
        `${cx.toFixed(2)},${topY.toFixed(2)}`,
        `${(cx + halfW).toFixed(2)},${baseY.toFixed(2)}`,
        `${(cx - halfW).toFixed(2)},${baseY.toFixed(2)}`,
      ].join(' ');
      return (
        <polygon
          points={pts}
          fill={fill}
          pointerEvents="none"
          {...commonStroke}
        />
      );
    }
    case 'square': {
      const side = cellSize * 0.58;
      return (
        <rect
          x={cx - side / 2}
          y={cy - side / 2}
          width={side}
          height={side}
          rx={1.5}
          ry={1.5}
          fill={fill}
          pointerEvents="none"
          {...commonStroke}
        />
      );
    }
    case 'heart': {
      const d = buildHeartPath(cx, cy, cellSize * 0.34);
      return (
        <path
          d={d}
          fill={fill}
          pointerEvents="none"
          {...commonStroke}
        />
      );
    }
    case 'star': {
      const pts = buildStarPoints(
        cx,
        cy + cellSize * 0.02,
        cellSize * 0.36,
        cellSize * 0.155
      );
      return (
        <polygon
          points={pts}
          fill={fill}
          pointerEvents="none"
          {...commonStroke}
        />
      );
    }
  }
}

export interface ShapeGridCanvasProps {
  title: string;
  instructions: string;
  paper: PaperConfig;
  cols: number;
  rows: number;
  pages: WorksheetGrid[];
  shapeMode: ShapeMode;
  singleShape: ShapeKind;
  showNameDate: boolean;
  showCoordinates: boolean;
  showTracingHints: boolean;
  showCenterDots: boolean;
  themeId: ThemeId;
  hostTier?: HostTier;
  sheetWidthClass?: string;
  onRegisterSvg: (pageIndex: number, el: SVGSVGElement | null) => void;
  onCellClick: (pageIndex: number, row: number, col: number) => void;
  onCellErase: (pageIndex: number, row: number, col: number) => void;
}

export function ShapeGridCanvas({
  title,
  instructions,
  paper,
  cols,
  rows,
  pages,
  shapeMode,
  singleShape,
  showNameDate,
  showCoordinates,
  showTracingHints,
  showCenterDots,
  themeId,
  hostTier = 'free',
  sheetWidthClass = 'sheet-fit-letter',
  onRegisterSvg,
  onCellClick,
  onCellErase,
}: ShapeGridCanvasProps) {
  const palette = THEME_PALETTES[themeId];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const showFreeWatermark = hostTier !== 'pro' && !activeTheme.isPro;

  const { widthPt, heightPt, marginPt } = paper;
  const innerX = marginPt;
  const innerY = marginPt;
  const innerW = widthPt - marginPt * 2;
  const innerH = heightPt - marginPt * 2;
  const centerX = widthPt / 2;

  const displayTitle = clampText(
    title || 'Copy the Shapes into the Blank Grid',
    62
  );
  const displayInstructions = instructions.trim()
    ? clampText(instructions, 96)
    : '';

  const singleShapeLabel =
    SHAPE_OPTIONS.find((s) => s.id === singleShape)?.label ?? 'Diamond';
  const shapeSummary =
    shapeMode === 'mixed' ? 'Mixed Shapes' : `${singleShapeLabel}s`;

  const aspectClass =
    paper.id === 'a4' ? 'aspect-[595.28/841.89]' : 'aspect-[612/792]';

  // Vertical layout math inside the 36pt safe margin
  const nameDateHeight = showNameDate ? 26 : 0;
  const titleY = innerY + nameDateHeight + 20;
  const instructionsY = titleY + 18;
  const headerBottomY = displayInstructions
    ? instructionsY + 16
    : titleY + 18;

  const footerY = innerY + innerH - 4;
  const footerTopY = footerY - 18;

  const coordLeftPad = showCoordinates ? 20 : 0;
  const coordTopPad = showCoordinates ? 15 : 0;
  const gridGap = showCoordinates ? 30 : 34;

  const availableH = Math.max(120, footerTopY - headerBottomY);
  const availableW = innerW - (showCoordinates ? coordLeftPad * 2 : 0);
  const maxSingleGridH = (availableH - gridGap - coordTopPad * 2) / 2;

  const rawCellSize = Math.min(availableW / cols, maxSingleGridH / rows, 68);
  const cellSize = Math.max(24, Math.floor(rawCellSize * 10) / 10);

  const gridW = cellSize * cols;
  const gridH = cellSize * rows;

  const totalGridsBlockH = gridH * 2 + gridGap + coordTopPad * 2;
  const verticalSlack = Math.max(0, availableH - totalGridsBlockH);

  const gridX = centerX - gridW / 2;
  const topGridY = headerBottomY + verticalSlack * 0.42 + coordTopPad;
  const bottomGridY = topGridY + gridH + gridGap + coordTopPad;

  const bodyFont = '"Helvetica", Arial, sans-serif';
  const metaFont = '"Courier", monospace';

  const pageCount = pages.length;

  return (
    <>
      {pages.map((grid, pageIndex) => {
        const pageNumber = pageIndex + 1;

        return (
          <div
            key={`${paper.id}-${pageNumber}`}
            className={`print-sheet-frame mx-auto shrink-0 overflow-hidden ${aspectClass} ${sheetWidthClass} bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12),0_2px_6px_rgba(15,23,42,0.06)] ring-1 ring-slate-900/8`}
          >
            <svg
              ref={(el) => onRegisterSvg(pageIndex, el)}
              xmlns="http://www.w3.org/2000/svg"
              width={widthPt}
              height={heightPt}
              viewBox={`0 0 ${widthPt} ${heightPt}`}
              preserveAspectRatio="xMidYMid meet"
              className="w-full h-auto block"
              role="img"
              aria-label={`${displayTitle} - Page ${pageNumber} of ${pageCount}`}
            >
              {/* Full-bleed flat sheet background */}
              <rect
                x={0}
                y={0}
                width={widthPt}
                height={heightPt}
                fill={palette.pageFill}
              />

              {/* Optional Name & Date classroom header line */}
              {showNameDate ? (
                <g>
                  <text
                    x={innerX}
                    y={innerY + 12}
                    fill={palette.subtitleFill}
                    fontFamily={bodyFont}
                    fontSize={10}
                    fontWeight={600}
                    dominantBaseline="alphabetic"
                  >
                    Name:
                  </text>
                  <line
                    x1={innerX + 36}
                    y1={innerY + 13}
                    x2={innerX + innerW * 0.58}
                    y2={innerY + 13}
                    stroke={palette.ruleStroke}
                    strokeWidth={0.75}
                  />
                  <text
                    x={innerX + innerW * 0.66}
                    y={innerY + 12}
                    fill={palette.subtitleFill}
                    fontFamily={bodyFont}
                    fontSize={10}
                    fontWeight={600}
                    dominantBaseline="alphabetic"
                  >
                    Date:
                  </text>
                  <line
                    x1={innerX + innerW * 0.66 + 32}
                    y1={innerY + 13}
                    x2={innerX + innerW}
                    y2={innerY + 13}
                    stroke={palette.ruleStroke}
                    strokeWidth={0.75}
                  />
                </g>
              ) : null}

              {/* Worksheet Title */}
              <text
                x={centerX}
                y={titleY}
                fill={palette.headingFill}
                fontFamily={bodyFont}
                fontSize={17.5}
                fontWeight={700}
                textAnchor="middle"
                dominantBaseline="alphabetic"
              >
                {displayTitle}
              </text>

              {/* Optional Instructions Subtitle */}
              {displayInstructions ? (
                <text
                  x={centerX}
                  y={instructionsY}
                  fill={palette.subtitleFill}
                  fontFamily={bodyFont}
                  fontSize={10}
                  fontWeight={400}
                  textAnchor="middle"
                  dominantBaseline="alphabetic"
                >
                  {displayInstructions}
                </text>
              ) : null}

              {/* ==================== TOP DEMONSTRATION GRID ==================== */}
              <g>
                {/* Optional Column & Row Coordinate Labels */}
                {showCoordinates ? (
                  <g>
                    {Array.from({ length: cols }, (_, c) => (
                      <text
                        key={`top-col-${c}`}
                        x={gridX + c * cellSize + cellSize / 2}
                        y={topGridY - 5}
                        fill={palette.coordTextFill}
                        fontFamily={bodyFont}
                        fontSize={9}
                        fontWeight={600}
                        textAnchor="middle"
                        dominantBaseline="alphabetic"
                      >
                        {COLUMN_LETTERS[c]}
                      </text>
                    ))}
                    {Array.from({ length: rows }, (_, r) => (
                      <text
                        key={`top-row-${r}`}
                        x={gridX - 7}
                        y={topGridY + r * cellSize + cellSize / 2 + 3}
                        fill={palette.coordTextFill}
                        fontFamily={bodyFont}
                        fontSize={9}
                        fontWeight={600}
                        textAnchor="end"
                        dominantBaseline="alphabetic"
                      >
                        {r + 1}
                      </text>
                    ))}
                  </g>
                ) : null}

                {/* Interactive cells (clean vector rects, zero screen chrome exported) */}
                {Array.from({ length: rows }, (_, r) =>
                  Array.from({ length: cols }, (_, c) => {
                    const x = gridX + c * cellSize;
                    const y = topGridY + r * cellSize;
                    const cell = grid[r]?.[c] ?? null;
                    const swatch = cell
                      ? palette.swatches[cell.colorIndex % palette.swatches.length]
                      : null;

                    return (
                      <g key={`model-${r}-${c}`}>
                        <rect
                          x={x}
                          y={y}
                          width={cellSize}
                          height={cellSize}
                          fill={palette.cellFill}
                          stroke={palette.gridStroke}
                          strokeWidth={0.95}
                          cursor="pointer"
                          onClick={() => onCellClick(pageIndex, r, c)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            onCellErase(pageIndex, r, c);
                          }}
                        />
                        {cell && swatch
                          ? renderVectorShape({
                              shape: cell.shape,
                              cx: x + cellSize / 2,
                              cy: y + cellSize / 2,
                              cellSize,
                              fill: swatch.fill,
                              stroke: swatch.stroke,
                              strokeWidth: swatch.strokeWidth,
                            })
                          : null}
                      </g>
                    );
                  })
                )}

                {/* Crisp outer perimeter frame for Top Grid */}
                <rect
                  x={gridX}
                  y={topGridY}
                  width={gridW}
                  height={gridH}
                  fill="none"
                  stroke={palette.gridOuterStroke}
                  strokeWidth={1.2}
                  pointerEvents="none"
                />
              </g>

              {/* ==================== BOTTOM BLANK PRACTICE GRID ==================== */}
              <g>
                {/* Optional Column & Row Coordinate Labels */}
                {showCoordinates ? (
                  <g>
                    {Array.from({ length: cols }, (_, c) => (
                      <text
                        key={`bot-col-${c}`}
                        x={gridX + c * cellSize + cellSize / 2}
                        y={bottomGridY - 5}
                        fill={palette.coordTextFill}
                        fontFamily={bodyFont}
                        fontSize={9}
                        fontWeight={600}
                        textAnchor="middle"
                        dominantBaseline="alphabetic"
                      >
                        {COLUMN_LETTERS[c]}
                      </text>
                    ))}
                    {Array.from({ length: rows }, (_, r) => (
                      <text
                        key={`bot-row-${r}`}
                        x={gridX - 7}
                        y={bottomGridY + r * cellSize + cellSize / 2 + 3}
                        fill={palette.coordTextFill}
                        fontFamily={bodyFont}
                        fontSize={9}
                        fontWeight={600}
                        textAnchor="end"
                        dominantBaseline="alphabetic"
                      >
                        {r + 1}
                      </text>
                    ))}
                  </g>
                ) : null}

                {/* Blank practice grid cells + optional center dots / faint tracing hints */}
                {Array.from({ length: rows }, (_, r) =>
                  Array.from({ length: cols }, (_, c) => {
                    const x = gridX + c * cellSize;
                    const y = bottomGridY + r * cellSize;
                    const cx = x + cellSize / 2;
                    const cy = y + cellSize / 2;
                    const modelCell = grid[r]?.[c] ?? null;

                    return (
                      <g key={`practice-${r}-${c}`}>
                        <rect
                          x={x}
                          y={y}
                          width={cellSize}
                          height={cellSize}
                          fill={palette.cellFill}
                          stroke={palette.gridStroke}
                          strokeWidth={0.95}
                        />
                        {showCenterDots && !(showTracingHints && modelCell) ? (
                          <circle
                            cx={cx}
                            cy={cy}
                            r={1.5}
                            fill={palette.centerDotFill}
                          />
                        ) : null}
                        {showTracingHints && modelCell
                          ? renderVectorShape({
                              shape: modelCell.shape,
                              cx,
                              cy,
                              cellSize,
                              fill: 'none',
                              stroke: palette.tracingStroke,
                              strokeWidth: 1,
                              strokeDasharray: '2.5 2.5',
                            })
                          : null}
                      </g>
                    );
                  })
                )}

                {/* Crisp outer perimeter frame for Bottom Grid */}
                <rect
                  x={gridX}
                  y={bottomGridY}
                  width={gridW}
                  height={gridH}
                  fill="none"
                  stroke={palette.gridOuterStroke}
                  strokeWidth={1.2}
                />
              </g>

              {/* ==================== FOOTER & CONDITIONAL WATERMARK ==================== */}
              <text
                x={innerX}
                y={footerY}
                fill={palette.mutedTextFill}
                fontFamily={metaFont}
                fontSize={8}
                dominantBaseline="alphabetic"
              >
                {`${cols} × ${rows} Grid · ${shapeSummary}`}
              </text>

              {showFreeWatermark ? (
                <text
                  x={centerX}
                  y={footerY}
                  fill="#94A3B8"
                  fontFamily={bodyFont}
                  fontSize={8}
                  fontWeight={400}
                  letterSpacing={0.35}
                  textAnchor="middle"
                  dominantBaseline="alphabetic"
                >
                  PrintReadyTool.com
                </text>
              ) : null}

              <text
                x={innerX + innerW}
                y={footerY}
                fill={palette.mutedTextFill}
                fontFamily={metaFont}
                fontSize={8}
                fontWeight={700}
                textAnchor="end"
                dominantBaseline="alphabetic"
              >
                {pageCount > 1
                  ? `Page ${pageNumber} of ${pageCount}`
                  : paper.shortLabel}
              </text>
            </svg>
          </div>
        );
      })}
    </>
  );
}
