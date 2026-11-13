// Pixel art is a grid of whole cells, drawn two screen pixels per cell so the edges stay sharp.
const CELL = 2;

type Glyph = { cols: number; rows: number; cells: readonly (readonly [number, number])[] };

// Cells covered by a block of the given size, so a glyph can be written as a few blocks.
const block = (x: number, y: number, width: number, height: number): [number, number][] =>
  Array.from({ length: width * height }, (_, i) => [x + (i % width), y + Math.floor(i / width)]);

const MINUS: Glyph = { cols: 7, rows: 2, cells: block(0, 0, 7, 2) };

// A short arm of three columns going down, then a long arm of five going up. Each column is two cells tall.
const CHECK: Glyph = {
  cols: 8,
  rows: 7,
  // The top cell of each column.
  cells: [3, 4, 5, 4, 3, 2, 1, 0].flatMap((top, x) => block(x, top, 1, 2)),
};

const DOTS: Glyph = {
  cols: 8,
  rows: 2,
  cells: [0, 3, 6].flatMap((x) => block(x, 0, 2, 2)),
};

const PLUS: Glyph = { cols: 7, rows: 7, cells: [...block(3, 0, 1, 7), ...block(0, 3, 7, 1)] };

// A filled triangle pointing down. It marks the item menu button.
const CARET: Glyph = {
  cols: 6,
  rows: 3,
  cells: [...block(0, 0, 6, 1), ...block(1, 1, 4, 1), ...block(2, 2, 2, 1)],
};

// Chevrons, two cells thick, for Move up and Move down.
const CHEVRON_UP: Glyph = {
  cols: 8,
  rows: 4,
  // Row by row from the tip: the left column of each pair, then the right one. The tip is one pair.
  cells: [
    ...block(3, 0, 2, 1),
    ...[2, 1, 0].flatMap((x, i) => [...block(x, i + 1, 2, 1), ...block(6 - x, i + 1, 2, 1)]),
  ],
};

const CHEVRON_DOWN: Glyph = {
  cols: 8,
  rows: 4,
  cells: CHEVRON_UP.cells.map(([x, y]) => [x, 3 - y] as const),
};

// Turned a quarter: the tip is on the left or the right, for the calendar's previous and next buttons.
const CHEVRON_LEFT: Glyph = {
  cols: 4,
  rows: 8,
  cells: CHEVRON_UP.cells.map(([x, y]) => [y, x] as const),
};

const CHEVRON_RIGHT: Glyph = {
  cols: 4,
  rows: 8,
  cells: CHEVRON_LEFT.cells.map(([x, y]) => [3 - x, y] as const),
};

export const GLYPHS = {
  minus: MINUS,
  check: CHECK,
  dots: DOTS,
  plus: PLUS,
  caret: CARET,
  'chevron-up': CHEVRON_UP,
  'chevron-down': CHEVRON_DOWN,
  'chevron-left': CHEVRON_LEFT,
  'chevron-right': CHEVRON_RIGHT,
} as const;

export type PixelIconKind = keyof typeof GLYPHS;

// Takes its colour from the text colour of its parent.
export function PixelIcon({ kind }: { kind: PixelIconKind }) {
  const glyph = GLYPHS[kind];
  return (
    <svg
      className="pixel-icon"
      viewBox={`0 0 ${glyph.cols} ${glyph.rows}`}
      width={glyph.cols * CELL}
      height={glyph.rows * CELL}
      aria-hidden="true"
    >
      {glyph.cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
      ))}
    </svg>
  );
}
