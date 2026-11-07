import type { CSSProperties, ReactNode } from 'react';

type PopupProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

// A popup is a sibling of the input frame, because the frame's clip-path would cut it off.
export function Popup({ children, className, style }: PopupProps) {
  return (
    <div className={className ? `popup ${className}` : 'popup'} style={style}>
      <div className="popup-ring-middle">
        <div className="popup-ring-inner">{children}</div>
      </div>
    </div>
  );
}
