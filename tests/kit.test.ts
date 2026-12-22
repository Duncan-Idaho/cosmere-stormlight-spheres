import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('le module d’essai charge le repos.mjs du kit, copié tel quel', () => {
  const read = (path: string) => readFileSync(`tests/e2e/${path}`, 'utf8');
  expect(read('modules/essais/repos.mjs')).toBe(read('kit/repos.mjs'));
});
