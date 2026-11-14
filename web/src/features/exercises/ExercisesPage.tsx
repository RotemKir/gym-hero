import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { EXERCISE_NAME_MAX } from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { canAddExercise, newExerciseName } from '../../ui/picker-rows.ts';
import { Panel } from '../../ui/Panel.tsx';
import { EXERCISES_KEY } from '../workout/use-workout.ts';
import { filterExercises } from './exercise-rules.ts';
import { createExercise, fetchExercises } from './exercises-api.ts';

const exercisePath = (id: string) => `/exercises/${encodeURIComponent(id)}`;

export function ExercisesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: EXERCISES_KEY, queryFn: fetchExercises });
  const [text, setText] = useState('');
  const add = useMutation({
    mutationFn: createExercise,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: EXERCISES_KEY });
      void navigate(exercisePath(created.id));
    },
  });

  const exercises = data?.items ?? [];
  const shown = filterExercises(exercises, text);
  const canAdd = canAddExercise(
    exercises.map((exercise) => exercise.name),
    text,
  );
  const addExercise = () => {
    if (canAdd && !add.isPending) {
      add.mutate(newExerciseName(text));
    }
  };

  // Up and Down move between rows. Enter and Space open the row.
  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      void navigate(exercisePath(id));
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
    <Panel className="panel-fill">
      <h2 className="panel-title">Exercises</h2>
      <div className="exercise-search">
        <InputFrame>
          <input
            className="text-input exercise-search-input"
            type="text"
            autoComplete="off"
            maxLength={EXERCISE_NAME_MAX}
            aria-label="Search exercises"
            placeholder="Search exercises"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addExercise();
              }
            }}
          />
        </InputFrame>
        <Button disabled={!canAdd} isBusy={add.isPending} onClick={addExercise}>
          Add
        </Button>
      </div>
      {isPending ? (
        <p className="empty-state">Loading...</p>
      ) : exercises.length === 0 ? (
        <p className="empty-state">No exercises yet. Add the first one.</p>
      ) : (
        shown.length > 0 && (
          <div className="grid-scroll">
            <table className="data-table exercise-table">
              <thead>
                <tr className="data-table-header-row">
                  <th className="data-table-header-cell">Name</th>
                  <th className="data-table-header-cell data-table-header-cell-number">Sets</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((exercise) => (
                  <tr
                    className="data-table-row data-table-row-link exercise-row"
                    key={exercise.id}
                    tabIndex={0}
                    onClick={() => void navigate(exercisePath(exercise.id))}
                    onKeyDown={(event) => onRowKeyDown(event, exercise.id)}
                  >
                    <td className="data-table-cell">{exercise.name}</td>
                    <td className="data-table-cell data-table-cell-number">{exercise.setCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </Panel>
  );
}
