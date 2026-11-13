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
  // True while the action of this button runs, so the disabled button shows a progress cursor.
  isBusy?: boolean;
};

export function Button({ children, onClick, disabled, isBusy }: ButtonProps) {
  return (
    <button
      type="button"
      className={isBusy ? 'button button-busy' : 'button'}
      onClick={onClick}
      disabled={disabled}
    >
      <ButtonRings>{children}</ButtonRings>
    </button>
  );
}
