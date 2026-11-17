import { NavLink } from 'react-router-dom';
import { ButtonRings } from '../ui/Button.tsx';

const items = [
  { to: '/activities', label: 'Activities', end: false },
  { to: '/charts', label: 'Charts', end: false },
  { to: '/exercises', label: 'Exercises', end: false },
  { to: '/users', label: 'Users', end: false },
  { to: '/garmin', label: 'Garmin', end: false },
];

export function SideNav() {
  return (
    <nav className="side-nav" aria-label="Main">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            isActive
              ? 'button side-nav-item side-nav-item-current button-current'
              : 'button side-nav-item'
          }
        >
          <ButtonRings>{item.label}</ButtonRings>
        </NavLink>
      ))}
    </nav>
  );
}
