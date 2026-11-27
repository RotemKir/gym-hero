import type { KeyboardEvent, ReactNode } from 'react';

type LinkRowProps = {
  // Opens the details of the row. A click, Enter and Space all call it.
  onOpen: () => void;
  children: ReactNode;
};

// A table row that opens its details. It takes focus with Tab. Enter and Space open it, and
// ArrowUp and ArrowDown move focus to the row above or below.
export function LinkRow({ onOpen, children }: LinkRowProps) {
  const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const sibling =
        event.key === 'ArrowDown'
          ? event.currentTarget.nextElementSibling
          : event.currentTarget.previousElementSibling;
      if (sibling instanceof HTMLElement) {
        sibling.focus();
      }
    }
  };

  return (
    <tr
      className="data-table-row data-table-row-link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={onKeyDown}
    >
      {children}
    </tr>
  );
}
