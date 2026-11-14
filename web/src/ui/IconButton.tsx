import type { MouseEvent } from 'react';
import { ButtonRings } from './Button.tsx';
import { PixelIcon, type PixelIconKind } from './PixelIcon.tsx';

const GLYPH_OF = {
  remove: 'minus',
  confirm: 'check',
  menu: 'caret',
} as const satisfies Record<string, PixelIconKind>;

export type IconButtonKind = keyof typeof GLYPH_OF;

const KIND_CLASS: Record<IconButtonKind, string> = {
  remove: 'icon-button',
  confirm: 'icon-button icon-button-confirm',
  menu: 'icon-button icon-button-menu',
};

type IconButtonProps = {
  kind: IconButtonKind;
  // The accessible name and the tooltip, because the button has no text.
  label: string;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  // For a button that opens a menu or another popup.
  hasMenu?: boolean;
  popup?: 'menu' | 'dialog';
  isExpanded?: boolean;
  // Lets the page find the button again, for example to put focus back on it.
  menuId?: string;
  // Extra class for a button that needs its own colours, such as the toast's close button.
  className?: string;
};

export function IconButton({
  kind,
  label,
  onClick,
  disabled,
  hasMenu,
  popup = 'menu',
  isExpanded,
  menuId,
  className,
}: IconButtonProps) {
  return (
    <button
      type="button"
      className={`button ${KIND_CLASS[kind]}${className ? ` ${className}` : ''}`}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      {...(hasMenu ? { 'aria-haspopup': popup, 'aria-expanded': isExpanded === true } : {})}
      data-menu-id={menuId}
    >
      <ButtonRings>
        <PixelIcon kind={GLYPH_OF[kind]} />
      </ButtonRings>
    </button>
  );
}
