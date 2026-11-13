import { useCallback, useId, useRef, useState } from 'react';
import { activityTypeLabel } from '@gym-hero/shared';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { IconButton } from '../../ui/IconButton.tsx';
import { Popup } from '../../ui/Popup.tsx';
import { useDismiss } from '../../ui/use-dismiss.ts';

type TypeFilterProps = {
  available: string[];
  selected: string[];
  onChange: (types: string[]) => void;
};

// A multi-select dropdown with no text input. No ticked type means all types.
export function TypeFilter({ available, selected, onChange }: TypeFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const labelId = useId();
  const close = useCallback(() => setIsOpen(false), []);
  useDismiss(container, isOpen, close);

  const toggle = (type: string) =>
    onChange(selected.includes(type) ? selected.filter((t) => t !== type) : [...selected, type]);

  return (
    <div className="filter-field" ref={container}>
      <span className="filter-label" id={labelId}>
        Type
      </span>
      <div className="input-wrap">
        <InputFrame>
          <button
            type="button"
            className="text-input filter-input"
            aria-labelledby={labelId}
            aria-haspopup="true"
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
          >
            Choose types
          </button>
        </InputFrame>
        <IconButton
          kind="menu"
          label="Open type menu"
          hasMenu
          isExpanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        />
        {isOpen && (
          <Popup>
            <div className="type-menu" role="group" aria-label="Activity types">
              {available.length === 0 && <span className="empty-state">No types yet.</span>}
              {available.map((type) => (
                <label className="type-option" key={type}>
                  <input
                    type="checkbox"
                    className="select-check"
                    checked={selected.includes(type)}
                    onChange={() => toggle(type)}
                  />
                  {activityTypeLabel(type)}
                </label>
              ))}
            </div>
          </Popup>
        )}
      </div>
    </div>
  );
}
