import type { ReactNode } from 'react';

// The same three rings as a button. The outer ring turns white while the input inside has keyboard focus.
export function InputFrame({ children }: { children: ReactNode }) {
  return (
    <span className="input-ring">
      <span className="input-ring-middle">
        <span className="input-ring-inner">{children}</span>
      </span>
    </span>
  );
}
