import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { newId } from './new-id.ts';

describe('newId', () => {
  it('gives a UUID that the shared schemas accept', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(z.uuid().safeParse(newId()).success).toBe(true);
    }
  });

  it('gives a different id each time', () => {
    expect(new Set(Array.from({ length: 100 }, newId)).size).toBe(100);
  });
});
