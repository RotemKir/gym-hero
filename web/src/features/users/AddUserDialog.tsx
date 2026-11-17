import { useId, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { USER_NAME_MAX, type User } from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { ModalDialog } from '../../ui/ModalDialog.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { TestResult } from './TestResult.tsx';
import { checkUserName, type TestState } from './user-rules.ts';
import { USERS_KEY, createUser, fetchUsers, testKey } from './users-api.ts';

type AddUserDialogProps = {
  // The text of the search field, so a name typed there is not typed again.
  initialName: string;
  onAdded: (user: User) => void;
  onClosed: () => void;
};

export function AddUserDialog({ initialName, onAdded, onClosed }: AddUserDialogProps) {
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: USERS_KEY, queryFn: fetchUsers });
  const [name, setName] = useState(initialName);
  const [key, setKey] = useState('');
  const [test, setTest] = useState<TestState>(null);
  const titleId = useId();
  const nameId = useId();
  const keyId = useId();
  const errorId = useId();

  const add = useMutation({
    mutationFn: () => createUser(name, key),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: USERS_KEY });
      onAdded(created);
    },
  });
  const run = useMutation({
    mutationFn: () => testKey({ garminKey: key }),
    onMutate: () => setTest('testing'),
    onSuccess: setTest,
    onError: () => setTest(null),
  });

  const check = checkUserName(list.data?.items ?? [], null, name);
  const hasKey = key.trim() !== '';
  const canAdd = check === 'ok' && hasKey && !add.isPending;
  const submit = () => {
    if (canAdd) {
      add.mutate();
    }
  };

  return (
    <ModalDialog
      className="user-dialog"
      labelledBy={titleId}
      focusSelector="input"
      onClosed={onClosed}
    >
      {(close) => (
        <Panel className="picker-panel">
          <div className="picker-head">
            <h2 className="panel-title" id={titleId}>
              Add user
            </h2>
          </div>
          <div className="user-dialog-field">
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
                    submit();
                  }
                }}
              />
            </InputFrame>
          </div>
          <p className="user-error user-dialog-error" id={errorId}>
            {check === 'taken' ? 'That name already exists.' : ''}
          </p>
          <div className="user-dialog-field">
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
                value={key}
                onChange={(event) => {
                  setKey(event.target.value);
                  setTest(null);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    submit();
                  }
                }}
              />
            </InputFrame>
            <Button
              disabled={!hasKey || run.isPending}
              isBusy={run.isPending}
              onClick={() => run.mutate()}
            >
              Test
            </Button>
          </div>
          <div className="user-dialog-result">
            <TestResult state={test} />
          </div>
          <div className="user-dialog-actions">
            <Button onClick={close}>Cancel</Button>
            <Button disabled={!canAdd} isBusy={add.isPending} onClick={submit}>
              Add
            </Button>
          </div>
        </Panel>
      )}
    </ModalDialog>
  );
}
