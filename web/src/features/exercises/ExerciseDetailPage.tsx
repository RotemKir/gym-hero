import { useEffect, useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { EXERCISE_NAME_MAX, type ExerciseWithCount } from '@gym-hero/shared';
import { IconButton } from '../../ui/IconButton.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { EXERCISES_KEY } from '../workout/use-workout.ts';
import { checkNewName, setsLabel } from './exercise-rules.ts';
import { fetchExercise, fetchExercises, removeExercise, renameExercise } from './exercises-api.ts';
import { RemoveExerciseDialog } from './RemoveExerciseDialog.tsx';

const exerciseKey = (id: string) => ['exercise', id];

export function ExerciseDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const exercise = useQuery({ queryKey: exerciseKey(id), queryFn: () => fetchExercise(id) });

  // An exercise that does not exist shows the error toast and sends the user to the list.
  useEffect(() => {
    if (exercise.isError) {
      void navigate('/exercises', { replace: true });
    }
  }, [exercise.isError, navigate]);

  if (!exercise.data) {
    return (
      <Panel>
        <p className="empty-state">Loading...</p>
      </Panel>
    );
  }
  // The key restarts the form from the saved name after a rename.
  return <ExerciseDetail key={exercise.data.name} saved={exercise.data} />;
}

function ExerciseDetail({ saved }: { saved: ExerciseWithCount }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: EXERCISES_KEY, queryFn: fetchExercises });
  const [name, setName] = useState(saved.name);
  const [isRemoving, setIsRemoving] = useState(false);
  const nameId = useId();
  const errorId = useId();

  const rename = useMutation({
    mutationFn: (value: string) => renameExercise(saved.id, value),
    onSuccess: async (renamed) => {
      queryClient.setQueryData(exerciseKey(saved.id), renamed);
      await queryClient.invalidateQueries({ queryKey: EXERCISES_KEY });
    },
  });
  const remove = useMutation({
    mutationFn: () => removeExercise(saved.id),
    onSuccess: async () => {
      void navigate('/exercises', { replace: true });
      queryClient.removeQueries({ queryKey: exerciseKey(saved.id) });
      await queryClient.invalidateQueries({ queryKey: EXERCISES_KEY });
    },
  });

  const check = list.data ? checkNewName(list.data.items, saved, name) : 'unchanged';
  const canSave = check === 'ok' && !rename.isPending;
  const save = () => {
    if (canSave) {
      rename.mutate(name);
    }
  };

  return (
    <div className="exercise-detail">
      <Panel>
        <div className="exercise-title-row exercise-detail-title">
          <IconButton
            kind="remove"
            label="Remove exercise"
            disabled={saved.setCount > 0 || remove.isPending}
            onClick={() => setIsRemoving(true)}
          />
          <h2 className="panel-title">{saved.name}</h2>
        </div>
        <div className="exercise-name-row">
          <label className="exercise-label" htmlFor={nameId}>
            Name:
          </label>
          <InputFrame>
            <input
              id={nameId}
              className="text-input exercise-name-input"
              type="text"
              autoComplete="off"
              maxLength={EXERCISE_NAME_MAX}
              aria-invalid={check === 'taken' ? true : undefined}
              aria-describedby={check === 'taken' ? errorId : undefined}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  save();
                } else if (event.key === 'Escape') {
                  setName(saved.name);
                }
              }}
            />
          </InputFrame>
          <IconButton kind="confirm" label="Save name" disabled={!canSave} onClick={save} />
        </div>
        <p className="exercise-name-error" id={errorId}>
          {check === 'taken' ? 'That name already exists.' : ''}
        </p>
        <div className="exercise-used-row">
          <span className="exercise-label">Used in:</span>
          <span className="exercise-used-value">{setsLabel(saved.setCount)}</span>
        </div>
      </Panel>
      <Panel>
        <h2 className="panel-title">Charts</h2>
        <div className="exercise-charts-placeholder">
          Charts for this exercise will appear here (UC-11 and UC-12).
        </div>
      </Panel>
      {isRemoving && (
        <RemoveExerciseDialog
          name={saved.name}
          onConfirm={() => remove.mutate()}
          onClosed={() => setIsRemoving(false)}
        />
      )}
    </div>
  );
}
