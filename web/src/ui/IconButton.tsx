import { ButtonRings } from './Button.tsx';

// Pixel art is a grid of whole cells, drawn two screen pixels per cell so the edges stay sharp.
const CELL = 2;

type Glyph = { cols: number; rows: number; cells: readonly (readonly [number, number])[] };

const MINUS: Glyph = {
  cols: 7,
  rows: 2,
  cells: [0, 1, 2, 3, 4, 5, 6].flatMap((x) => [[x, 0] as const, [x, 1] as const]),
};

// A little larger than the first version, which was 14 x 12 px. A short arm of three columns going down, then a long arm of five going up. Each column is two cells tall.
const CHECK: Glyph = {
  cols: 8,
  rows: 7,
  // The top cell of each column.
  cells: [3, 4, 5, 4, 3, 2, 1, 0].flatMap((top, x) => [[x, top] as const, [x, top + 1] as const]),
};

const DOTS: Glyph = {
  cols: 8,
  rows: 2,
  cells: [0, 1, 3, 4, 6, 7].flatMap((x) => [[x, 0] as const, [x, 1] as const]),
};

const GLYPHS = { remove: MINUS, confirm: CHECK, edit: DOTS } as const;

export type IconButtonKind = keyof typeof GLYPHS;

const KIND_CLASS: Record<IconButtonKind, string> = {
  remove: 'icon-button',
  confirm: 'icon-button icon-button-confirm',
  edit: 'icon-button icon-button-edit',
};

type IconButtonProps = {
  kind: IconButtonKind;
  // The accessible name and the tooltip, because the button has no text.
  label: string;
  onClick: () => void;
  disabled?: boolean;
};

export function IconButton({ kind, label, onClick, disabled }: IconButtonProps) {
  const glyph = GLYPHS[kind];
  return (
    <button
      type="button"
      className={`button ${KIND_CLASS[kind]}`}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      <ButtonRings>
        <svg
          className="icon-button-glyph"
          viewBox={`0 0 ${glyph.cols} ${glyph.rows}`}
          width={glyph.cols * CELL}
          height={glyph.rows * CELL}
          aria-hidden="true"
        >
          {glyph.cells.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
          ))}
        </svg>
      </ButtonRings>
    </button>
  );
}
