import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Garde-fou : aucun fichier source ne doit devenir un « fichier-dieu ». */
const MAX_LINES = 400;
const ROOT = join(__dirname, '..');
const DIRS = ['src', 'tests', 'e2e'];
const EXT = /\.(ts|css|html)$/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : EXT.test(name) ? [p] : [];
  });
}

describe('taille des fichiers', () => {
  const files = DIRS.flatMap((d) => walk(join(ROOT, d)));

  it('trouve bien les fichiers du projet', () => {
    expect(files.length).toBeGreaterThan(30);
  });

  it(`aucun fichier ne dépasse ${MAX_LINES} lignes`, () => {
    const big = files
      .map((f) => ({ file: relative(ROOT, f), lines: readFileSync(f, 'utf8').split('\n').length }))
      .filter((f) => f.lines > MAX_LINES);
    expect(big).toEqual([]);
  });
});
