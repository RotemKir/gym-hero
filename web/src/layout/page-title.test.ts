import { describe, expect, it } from 'vitest';
import { pageTitle } from './page-title.ts';

describe('pageTitle', () => {
  it('names the activities and Garmin pages', () => {
    expect(pageTitle('/activities', null, false)).toBe('Activities - Gym Hero');
    expect(pageTitle('/garmin', null, false)).toBe('Garmin - Gym Hero');
  });

  it('names the charts page', () => {
    expect(pageTitle('/charts', null, false)).toBe('Charts - Gym Hero');
  });

  it('names the exercises list and an exercise page', () => {
    expect(pageTitle('/exercises', null, false)).toBe('Exercises - Gym Hero');
    expect(pageTitle('/exercises/abc', null, false)).toBe('Exercises - Gym Hero');
  });

  it('names the users list and a user page', () => {
    expect(pageTitle('/users', null, false)).toBe('Users - Gym Hero');
    expect(pageTitle('/users/abc', null, false, 'Ann Lee')).toBe('Ann Lee - Gym Hero');
    expect(pageTitle('/users/abc', null, false)).toBe('Users - Gym Hero');
  });

  it('names the activity type on a details page and falls back while it loads', () => {
    expect(pageTitle('/activities/abc', 'strength_training', false)).toBe(
      'Strength training - Gym Hero',
    );
    expect(pageTitle('/activities/abc', null, false)).toBe('Activity - Gym Hero');
  });

  it('uses the app name alone for any other path', () => {
    expect(pageTitle('/', null, false)).toBe('Gym Hero');
  });

  it('adds the DEV prefix in a dev run', () => {
    expect(pageTitle('/garmin', null, true)).toBe('DEV - Garmin - Gym Hero');
  });
});
