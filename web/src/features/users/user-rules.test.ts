import { describe, expect, it } from 'vitest';
import type { User } from '@gym-hero/shared';
import { checkUserName, filterUsers, splitMask } from './user-rules.ts';

const user = (id: string, name: string): User => ({
  id,
  name,
  garminKeyMask: `abcd-1234-secr${'•'.repeat(12)}`,
  syncStatus: 'never',
});

const ann = user('1', 'Ann Lee');
const bo = user('2', 'Bo');

describe('filterUsers', () => {
  it('keeps the names that contain the text, ignoring case', () => {
    expect(filterUsers([ann, bo], 'LEE')).toEqual([ann]);
  });

  it('keeps everyone for empty text', () => {
    expect(filterUsers([ann, bo], '  ')).toEqual([ann, bo]);
  });
});

describe('checkUserName', () => {
  it('rejects an empty or blank name', () => {
    expect(checkUserName([ann], null, '   ')).toBe('empty');
  });

  it('rejects a name another user has, ignoring case and spacing', () => {
    expect(checkUserName([ann, bo], bo, ' ann   LEE ')).toBe('taken');
    expect(checkUserName([ann], null, 'ANN lee')).toBe('taken');
  });

  it('accepts a new name', () => {
    expect(checkUserName([ann], null, 'Cy')).toBe('ok');
  });

  it('calls the saved name unchanged', () => {
    expect(checkUserName([ann, bo], ann, '  Ann   Lee ')).toBe('unchanged');
  });

  it('allows a change of case alone', () => {
    expect(checkUserName([ann, bo], ann, 'ANN LEE')).toBe('ok');
  });
});

describe('splitMask', () => {
  it('separates the visible characters from the bullets', () => {
    expect(splitMask(ann.garminKeyMask)).toEqual({
      visible: 'abcd-1234-secr',
      hidden: '•'.repeat(12),
    });
  });
});
