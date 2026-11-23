import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { USER_NAME_MAX } from '@gym-hero/shared';
import { Button } from '../../ui/Button.tsx';
import { InputFrame } from '../../ui/InputFrame.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { userStatusView } from '../garmin/sync-status.ts';
import { AddUserDialog } from './AddUserDialog.tsx';
import { filterUsers, splitMask } from './user-rules.ts';
import { USERS_KEY, fetchUsers } from './users-api.ts';

const userPath = (id: string) => `/users/${encodeURIComponent(id)}`;

export function UsersPage() {
  const navigate = useNavigate();
  const { data, isPending } = useQuery({ queryKey: USERS_KEY, queryFn: fetchUsers });
  const [text, setText] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const users = data?.items ?? [];
  const shown = filterUsers(users, text);

  // Up and Down move between rows. Enter and Space open the row.
  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      void navigate(userPath(id));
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
    <>
      <Panel className="panel-fill">
        <h2 className="panel-title">Users</h2>
        <div className="exercise-search">
          <InputFrame>
            <input
              className="text-input exercise-search-input"
              type="text"
              autoComplete="off"
              maxLength={USER_NAME_MAX}
              aria-label="Search users"
              placeholder="Search users"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </InputFrame>
          <Button onClick={() => setIsAdding(true)}>Add</Button>
        </div>
        {isPending ? (
          <p className="empty-state">Loading...</p>
        ) : users.length === 0 ? (
          <p className="empty-state">No users yet. Add the first one.</p>
        ) : (
          shown.length > 0 && (
            <div className="grid-scroll">
              <table className="data-table user-table">
                <thead>
                  <tr className="data-table-header-row">
                    <th className="data-table-header-cell user-status-cell">
                      <span className="visually-hidden">Garmin status</span>
                    </th>
                    <th className="data-table-header-cell">Name</th>
                    <th className="data-table-header-cell">Garmin key</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((user) => {
                    const mask = splitMask(user.garminKeyMask);
                    const status = userStatusView(user.syncStatus);
                    return (
                      <tr
                        className="data-table-row data-table-row-link exercise-row"
                        key={user.id}
                        tabIndex={0}
                        onClick={() => void navigate(userPath(user.id))}
                        onKeyDown={(event) => onRowKeyDown(event, user.id)}
                      >
                        <td className="data-table-cell user-status-cell">
                          <span className="status-indicator">
                            <span className="visually-hidden">{status.label}</span>
                            <span
                              className={`status-dot status-dot-${status.tone}`}
                              aria-hidden="true"
                            />
                          </span>
                        </td>
                        <td className="data-table-cell">{user.name}</td>
                        <td className="data-table-cell">
                          <span className="user-value">
                            {mask.visible}
                            <span className="user-key-mask">{mask.hidden}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </Panel>
      {isAdding && (
        <AddUserDialog
          initialName={text}
          onAdded={(user) => void navigate(userPath(user.id))}
          onClosed={() => setIsAdding(false)}
        />
      )}
    </>
  );
}
