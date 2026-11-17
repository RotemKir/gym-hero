import { normalizeUserName, userNameKey, type KeyTestResult, type User } from '@gym-hero/shared';

// The list page: the users whose name contains the text, ignoring case.
export function filterUsers(users: readonly User[], text: string): User[] {
  const key = userNameKey(text);
  return users.filter((user) => user.name.toLowerCase().includes(key));
}

export type NameCheck = 'empty' | 'taken' | 'unchanged' | 'ok';

// The name fields. Another user with the name blocks the save, and a change of case alone is allowed.
// For a new user pass no current user.
export function checkUserName(
  users: readonly User[],
  current: User | null,
  text: string,
): NameCheck {
  const name = normalizeUserName(text);
  if (name === '') {
    return 'empty';
  }
  const key = userNameKey(name);
  if (users.some((user) => user.id !== current?.id && userNameKey(user.name) === key)) {
    return 'taken';
  }
  return current && name === current.name ? 'unchanged' : 'ok';
}

export type TestState = KeyTestResult | 'testing' | null;

export const TEST_RESULT_TEXT: Record<Exclude<TestState, null>, string> = {
  testing: 'Testing...',
  accepted: 'Garmin accepted the key',
  rejected: 'Garmin rejected the key',
  'no-answer': 'Garmin did not answer',
};

// The class that colours the result line.
export const testResultClass = (state: Exclude<TestState, null>): string =>
  `user-test-result user-test-result-${state}`;

// The mask is shown as its visible characters and the bullets, so the list can colour the two parts.
export function splitMask(mask: string): { visible: string; hidden: string } {
  const visible = mask.replace(/•+$/, '');
  return { visible, hidden: mask.slice(visible.length) };
}
