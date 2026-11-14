import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
} from 'react';
import { DayPicker } from 'react-day-picker';
import { formatIsoDate, fromIsoDate, toIsoDate } from '@gym-hero/shared';
import { ButtonRings } from '../../ui/Button.tsx';
import { IconButton } from '../../ui/IconButton.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { PixelIcon, type PixelIconKind } from '../../ui/PixelIcon.tsx';
import { Popup } from '../../ui/Popup.tsx';
import { useDismiss } from '../../ui/use-dismiss.ts';

// The calendar's previous and next buttons use the button rings and a pixel chevron.
function monthButton(kind: PixelIconKind) {
  return function MonthButton({
    className: _className,
    ...props
  }: ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
      <button {...props} type="button" className="button icon-button date-picker-nav">
        <ButtonRings>
          <PixelIcon kind={kind} />
        </ButtonRings>
      </button>
    );
  };
}

const PreviousMonthButton = monthButton('chevron-left');
const NextMonthButton = monthButton('chevron-right');

type DateFilterProps = {
  id: string;
  label: string;
  text: string;
  // The committed date of this field, for the selected day in the calendar.
  value: string | null;
  // The days that would break the range are disabled: before From for To, after To for From.
  disabledBefore?: string | null;
  disabledAfter?: string | null;
  // The other end, for shading the days between From and To.
  rangeFrom: string | null;
  rangeTo: string | null;
  isInvalid: boolean;
  errorId: string;
  onText: (text: string) => void;
  onPick: (date: string | null) => void;
};

export function DateFilter({
  id,
  label,
  text,
  value,
  disabledBefore,
  disabledAfter,
  rangeFrom,
  rangeTo,
  isInvalid,
  errorId,
  onText,
  onPick,
}: DateFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setIsOpen(false), []);
  const focusInput = useCallback(() => input.current?.focus(), []);
  useDismiss(container, isOpen, close, focusInput);
  // Set when the keyboard or the calendar button opens the picker, so focus moves into it.
  const shouldFocusDay = useRef(false);
  useEffect(() => {
    if (!isOpen || !shouldFocusDay.current) {
      return;
    }
    shouldFocusDay.current = false;
    const day =
      container.current?.querySelector<HTMLElement>(
        '.date-picker-day-selected .date-picker-day, .date-picker-day-today .date-picker-day',
      ) ?? container.current?.querySelector<HTMLElement>('.date-picker-day:not(:disabled)');
    day?.focus();
  }, [isOpen]);

  const openWithFocus = () => {
    shouldFocusDay.current = true;
    setIsOpen(true);
  };

  const [today] = useState(() => toIsoDate(new Date()));
  const isTodayAllowed =
    (!disabledBefore || today >= disabledBefore) && (!disabledAfter || today <= disabledAfter);

  const pick = (date: string | null) => {
    onPick(date);
    setIsOpen(false);
    input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openWithFocus();
    }
  };

  return (
    <div className="filter-field" ref={container}>
      <label className="filter-label" htmlFor={id}>
        {label}:
      </label>
      <div className="input-wrap">
        <InputFrame>
          <input
            ref={input}
            id={id}
            className="text-input filter-input"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="dd/mm/yyyy"
            value={text}
            aria-invalid={isInvalid || undefined}
            aria-describedby={isInvalid ? errorId : undefined}
            onChange={(event) => onText(event.target.value)}
            onClick={() => (isOpen ? undefined : setIsOpen(true))}
            onKeyDown={onKeyDown}
          />
        </InputFrame>
        <IconButton
          kind="menu"
          label={`Open ${label} calendar`}
          hasMenu
          popup="dialog"
          isExpanded={isOpen}
          onClick={() => (isOpen ? setIsOpen(false) : openWithFocus())}
        />
        {isOpen && (
          <Popup>
            <div className="date-picker" role="dialog" aria-label={`Choose ${label} date`}>
              <DayPicker
                mode="single"
                weekStartsOn={1}
                showOutsideDays
                defaultMonth={fromIsoDate(value ?? today)}
                selected={value ? fromIsoDate(value) : undefined}
                onSelect={(date) => date && pick(toIsoDate(date))}
                disabled={[
                  ...(disabledBefore ? [{ before: fromIsoDate(disabledBefore) }] : []),
                  ...(disabledAfter ? [{ after: fromIsoDate(disabledAfter) }] : []),
                ]}
                modifiers={{
                  inRange:
                    rangeFrom && rangeTo
                      ? { after: fromIsoDate(rangeFrom), before: fromIsoDate(rangeTo) }
                      : [],
                }}
                modifiersClassNames={{ inRange: 'date-picker-day-range' }}
                components={{ PreviousMonthButton, NextMonthButton }}
                classNames={{
                  root: 'date-picker-root',
                  months: 'date-picker-months',
                  month_caption: 'date-picker-head',
                  caption_label: 'date-picker-title',
                  nav: 'date-picker-nav-bar',
                  month_grid: 'date-picker-grid',
                  weekday: 'date-picker-weekday',
                  day: 'date-picker-cell',
                  day_button: 'date-picker-day',
                  selected: 'date-picker-day-selected',
                  today: 'date-picker-day-today',
                  outside: 'date-picker-day-outside',
                  disabled: 'date-picker-day-disabled',
                }}
              />
              <div className="date-picker-foot">
                <button type="button" className="date-picker-link" onClick={() => pick(null)}>
                  Clear date
                </button>
                <button
                  type="button"
                  className="date-picker-link"
                  disabled={!isTodayAllowed}
                  onClick={() => pick(today)}
                >
                  Today
                </button>
              </div>
            </div>
          </Popup>
        )}
      </div>
    </div>
  );
}

// The text shown in a date field for a committed value.
export const dateText = (iso: string | null) => (iso ? formatIsoDate(iso) : '');
