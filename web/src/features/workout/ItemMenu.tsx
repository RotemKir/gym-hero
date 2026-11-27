import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PixelIcon, type PixelIconKind } from '../../ui/PixelIcon.tsx';
import { Popup } from '../../ui/Popup.tsx';
import { useMenuKeyboard } from '../../ui/use-menu-keyboard.ts';
import { placeMenu, type MenuPosition } from './item-menu.ts';

export interface MenuEntry {
  key: string;
  label: string;
  icon: PixelIconKind;
  // Remove and Ungroup are drawn in red.
  isDestructive?: boolean;
  isDisabled?: boolean;
  onSelect: () => void;
}

type ItemMenuProps = {
  // The menu button. The menu sits under it and a press on it is not an outside press.
  anchor: HTMLElement;
  label: string;
  entries: MenuEntry[];
  onClose: () => void;
};

// The menu of a set or a superset. It is a sibling of the rows, because their clip-path would cut it off.
export function ItemMenu({ anchor, label, entries, onClose }: ItemMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  // The button gets focus back when the menu closes by keyboard, so the user keeps their place.
  const close = (refocus: boolean) => {
    if (refocus) {
      anchor.focus();
    }
    onClose();
  };
  const [position, setPosition] = useState<MenuPosition | null>(null);

  useLayoutEffect(() => {
    // The popup's rings add to the size of the list inside it, so the popup is what gets measured.
    const menu = menuRef.current?.closest<HTMLElement>('.popup');
    if (!menu) {
      return;
    }
    const rect = anchor.getBoundingClientRect();
    setPosition(
      placeMenu(
        rect,
        { width: menu.offsetWidth, height: menu.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      ),
    );
  }, [anchor]);

  const onKeyDown = useMenuKeyboard(menuRef, position !== null, () => close(true));

  // The menu is fixed to the window, so anything that moves the button would leave it behind.
  useEffect(() => {
    const onPress = (event: MouseEvent) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target) &&
        !anchor.contains(event.target)
      ) {
        onClose();
      }
    };
    const closeQuietly = () => onClose();
    document.addEventListener('mousedown', onPress);
    document.addEventListener('scroll', closeQuietly, true);
    window.addEventListener('resize', closeQuietly);
    return () => {
      document.removeEventListener('mousedown', onPress);
      document.removeEventListener('scroll', closeQuietly, true);
      window.removeEventListener('resize', closeQuietly);
    };
  }, [anchor, onClose]);

  return (
    <Popup
      className="item-menu"
      style={position ? { left: position.left, top: position.top } : { visibility: 'hidden' }}
    >
      <div
        ref={menuRef}
        className="item-menu-list"
        role="menu"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        {entries.map((entry) => (
          <button
            key={entry.key}
            type="button"
            role="menuitem"
            className={
              entry.isDestructive ? 'item-menu-item item-menu-item-remove' : 'item-menu-item'
            }
            disabled={entry.isDisabled}
            onClick={() => {
              close(false);
              entry.onSelect();
            }}
          >
            <span className="item-menu-icon">
              <PixelIcon kind={entry.icon} />
            </span>
            <span>{entry.label}</span>
          </button>
        ))}
      </div>
    </Popup>
  );
}
