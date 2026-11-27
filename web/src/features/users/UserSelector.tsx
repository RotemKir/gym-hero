import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { IconButton } from '../../ui/IconButton.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Popup } from '../../ui/Popup.tsx';
import { useDismiss } from '../../ui/use-dismiss.ts';
import { useMenuKeyboard } from '../../ui/use-menu-keyboard.ts';
import { selectedUserStore } from './selected-user.ts';
import { useCurrentUser } from './use-current-user.ts';
import { fetchUsers, USERS_KEY } from './users-api.ts';
import { useQuery } from '@tanstack/react-query';

const NONE_LABEL = 'Pick a user';

// The last item of the title panel actions. A dropdown field with no label (docs/design-brief.md).
export function UserSelector() {
  const [isOpen, setIsOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLButtonElement>(null);
  // Null until the menu has a place, so it is never drawn at the end of the page first.
  const [position, setPosition] = useState<CSSProperties | null>(null);
  const close = useCallback(() => setIsOpen(false), []);
  const focusField = useCallback(() => field.current?.focus(), []);
  const inside = useMemo(() => [container, menu], []);
  useDismiss(inside, isOpen, close, focusField);

  // The title panel clips what hangs below it, so the menu is drawn on the page and placed by hand.
  // Its left edge lines up with the field, as the type menu does.
  const measure = useCallback((): CSSProperties | null => {
    const box = container.current?.getBoundingClientRect();
    return box
      ? {
          position: 'fixed',
          top: box.bottom,
          left: box.left,
          maxWidth: document.documentElement.clientWidth - box.left - 8,
        }
      : null;
  }, []);

  const toggle = () => {
    if (isOpen) {
      close();
      return;
    }
    // Measured before the first render of the menu, so it opens in place.
    setPosition(measure());
    setIsOpen(true);
  };

  // The place is read again when the window resizes, when anything scrolls and when the field or
  // the page changes size, because the layout can still shift after the click (fonts, list loads).
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const follow = () => {
      const next = measure();
      setPosition((current) =>
        current && next && current.top === next.top && current.left === next.left ? current : next,
      );
    };
    window.addEventListener('resize', follow);
    window.addEventListener('scroll', follow, true);
    const observer = new ResizeObserver(follow);
    if (container.current) {
      observer.observe(container.current);
    }
    observer.observe(document.body);
    return () => {
      window.removeEventListener('resize', follow);
      window.removeEventListener('scroll', follow, true);
      observer.disconnect();
    };
  }, [isOpen, measure]);

  const { userId } = useCurrentUser();
  const { data } = useQuery({ queryKey: USERS_KEY, queryFn: fetchUsers });
  const users = data?.items ?? [];
  const current = users.find((user) => user.id === userId);

  const pick = (id: string) => {
    selectedUserStore.set(id);
    close();
    focusField();
  };

  // The menu is drawn at the end of the page, so focus is moved into it when it opens.
  const onMenuKeyDown = useMenuKeyboard(
    menu,
    isOpen && position !== null && users.length > 0,
    () => {
      close();
      focusField();
    },
  );

  return (
    <div className="user-selector" ref={container}>
      <div className="input-wrap">
        <InputFrame>
          <button
            type="button"
            ref={field}
            className={
              current
                ? 'text-input filter-input user-selector-field'
                : 'text-input filter-input user-selector-field user-selector-none'
            }
            aria-label="User"
            aria-haspopup="menu"
            aria-expanded={isOpen}
            onClick={toggle}
          >
            {current?.name ?? NONE_LABEL}
          </button>
        </InputFrame>
        <IconButton
          kind="menu"
          label="Open user menu"
          hasMenu
          isExpanded={isOpen}
          onClick={toggle}
        />
        {isOpen &&
          position &&
          createPortal(
            // The keydown from an option bubbles up to this element.
            <div ref={menu} onKeyDown={onMenuKeyDown}>
              <Popup style={position}>
                <div className="type-menu user-menu" role="menu" aria-label="Users">
                  {users.length === 0 && <span className="empty-state">No users yet.</span>}
                  {users.map((user) => (
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={user.id === userId}
                      className="user-option"
                      key={user.id}
                      onClick={() => pick(user.id)}
                    >
                      {user.name}
                    </button>
                  ))}
                </div>
              </Popup>
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
}
