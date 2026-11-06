import type { ReactNode } from 'react';

// The button border uses the same three rings as a panel, so a link and a button can share it.
export function ButtonRings({ children }: { children: ReactNode }) {
  return (
    <span className="button-ring-middle">
      <span className="button-ring-inner">
        <span className="button-face">{children}</span>
      </span>
    </span>
  );
}

type ButtonProps = {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: 'action';
};

export function Button({ children, onClick, disabled, variant }: ButtonProps) {
  return (
    <button
      type="button"
      className={variant ? `button button-${variant}` : 'button'}
      onClick={onClick}
      disabled={disabled}
    >
      <ButtonRings>{children}</ButtonRings>
    </button>
  );
}
