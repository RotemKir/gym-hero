import type { ReactNode } from 'react';

// A popup is a sibling of the input frame, because the frame's clip-path would cut it off.
export function Popup({ children }: { children: ReactNode }) {
  return (
    <div className="popup">
      <div className="popup-ring-middle">
        <div className="popup-ring-inner">{children}</div>
      </div>
    </div>
  );
}
