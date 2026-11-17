import { useNavigate } from 'react-router-dom';
import { Button } from '../../ui/Button.tsx';

// Back sits in the title panel, left of Sync, like on the exercise page.
export function UserBack() {
  const navigate = useNavigate();
  return <Button onClick={() => void navigate('/users')}>{'<- Back'}</Button>;
}
