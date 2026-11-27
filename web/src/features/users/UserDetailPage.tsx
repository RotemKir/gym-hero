import { useEffect, useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { USER_NAME_MAX, type User } from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { IconButton } from '../../ui/IconButton.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { RemoveDialog } from '../../ui/RemoveDialog.tsx';
import { UserSyncPanels } from '../garmin/UserSyncPanels.tsx';
import { TestResult } from './TestResult.tsx';
import { checkUserName, type TestState } from './user-rules.ts';
import {
  USERS_KEY,
  fetchUser,
  fetchUsers,
  removeUser,
  renameUser,
  replaceUserKey,
  testKey,
  userKey,
} from './users-api.ts';

export function UserDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const user = useQuery({ queryKey: userKey(id), queryFn: () => fetchUser(id) });

  // A user that does not exist shows the error toast and sends the owner to the list.
  useEffect(() => {
    if (user.isError) {
      void navigate('/users', { replace: true });
    }
  }, [user.isError, navigate]);

  if (!user.data) {
    return (
      <Panel className="panel-fill">
        <p className="empty-state">Loading...</p>
      </Panel>
    );
  }
  // The key restarts the form for another user. A save keeps the form, so focus stays where it was.
  return <UserDetail key={user.data.id} saved={user.data} />;
}

function UserDetail({ saved }: { saved: User }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: USERS_KEY, queryFn: fetchUsers });
  const [name, setName] = useState(saved.name);
  // Null while the key field is untouched and shows the mask. Any edit makes it a new key.
  const [typedKey, setTypedKey] = useState<string | null>(null);
  const [test, setTest] = useState<TestState>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const nameId = useId();
  const keyId = useId();
  const errorId = useId();

  // The form shows the saved values after a save, so resetForm runs once the saved user is stored.
  const saveDone = async (updated: User, resetForm: () => void) => {
    queryClient.setQueryData(userKey(saved.id), updated);
    resetForm();
    await queryClient.invalidateQueries({ queryKey: USERS_KEY });
  };
  const rename = useMutation({
    mutationFn: (value: string) => renameUser(saved.id, value),
    onSuccess: (updated) => saveDone(updated, () => setName(updated.name)),
  });
  const replaceKey = useMutation({
    mutationFn: (value: string) => replaceUserKey(saved.id, value),
    // The mask of the new key shows, and a test result of the old text no longer applies.
    onSuccess: (updated) =>
      saveDone(updated, () => {
        setTypedKey(null);
        setTest(null);
      }),
  });
  const remove = useMutation({
    mutationFn: () => removeUser(saved.id),
    onSuccess: async () => {
      void navigate('/users', { replace: true });
      queryClient.removeQueries({ queryKey: userKey(saved.id) });
      await queryClient.invalidateQueries({ queryKey: USERS_KEY });
    },
  });
  const run = useMutation({
    mutationFn: () => testKey(typedKey === null ? { userId: saved.id } : { garminKey: typedKey }),
    onMutate: () => setTest('testing'),
    onSuccess: setTest,
    onError: () => setTest(null),
  });

  const check = list.data ? checkUserName(list.data.items, saved, name) : 'unchanged';
  const canSaveName = check === 'ok' && !rename.isPending;
  const newKey = typedKey !== null && typedKey.trim() !== '' ? typedKey : null;
  const canSaveKey = newKey !== null && !replaceKey.isPending;
  const canTest = (typedKey === null || newKey !== null) && !run.isPending;

  const saveName = () => {
    if (canSaveName) {
      rename.mutate(name);
    }
  };
  const saveKey = () => {
    if (newKey !== null && canSaveKey) {
      replaceKey.mutate(newKey);
    }
  };

  return (
    <>
      <Panel>
        <div className="exercise-title-row exercise-detail-title">
          <IconButton
            kind="remove"
            label="Remove user"
            disabled={remove.isPending}
            onClick={() => setIsRemoving(true)}
          />
          <h2 className="panel-title">{saved.name}</h2>
        </div>
        <div className="user-row">
          <label className="user-label" htmlFor={nameId}>
            Name:
          </label>
          <InputFrame>
            <input
              id={nameId}
              className="text-input user-input"
              type="text"
              autoComplete="off"
              maxLength={USER_NAME_MAX}
              aria-invalid={check === 'taken' ? true : undefined}
              aria-describedby={check === 'taken' ? errorId : undefined}
              value={name}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  saveName();
                } else if (event.key === 'Escape') {
                  setName(saved.name);
                }
              }}
            />
          </InputFrame>
          <IconButton kind="confirm" label="Save name" disabled={!canSaveName} onClick={saveName} />
        </div>
        <p className="user-error" id={errorId}>
          {check === 'taken' ? 'That name already exists.' : ''}
        </p>
        <div className="user-row">
          <label className="user-label" htmlFor={keyId}>
            Garmin key:
          </label>
          <InputFrame>
            <input
              id={keyId}
              className="text-input user-input"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={typedKey ?? saved.garminKeyMask}
              onFocus={(event) => {
                if (typedKey === null) {
                  event.target.select();
                }
              }}
              onChange={(event) => {
                setTypedKey(event.target.value);
                setTest(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  saveKey();
                } else if (event.key === 'Escape') {
                  setTypedKey(null);
                  setTest(null);
                }
              }}
            />
          </InputFrame>
          <Button disabled={!canTest} isBusy={run.isPending} onClick={() => run.mutate()}>
            Test
          </Button>
          <IconButton kind="confirm" label="Save key" disabled={!canSaveKey} onClick={saveKey} />
        </div>
        <div className="user-test-line">
          <TestResult state={test} />
        </div>
      </Panel>
      <UserSyncPanels userId={saved.id} />
      {isRemoving && (
        <RemoveDialog
          entity="user"
          name={saved.name}
          extraText="All their activities, sets and sync runs are removed too. Exercises stay."
          onConfirm={() => remove.mutate()}
          onClosed={() => setIsRemoving(false)}
        />
      )}
    </>
  );
}
