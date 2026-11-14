import { useNavigate } from 'react-router-dom';
import { Button } from '../../ui/Button.tsx';

// Back sits in the title panel, left of Sync, like the buttons of the activity details page.
export function ExerciseBack() {
  const navigate = useNavigate();
  return <Button onClick={() => void navigate('/exercises')}>{'<- Back'}</Button>;
}
