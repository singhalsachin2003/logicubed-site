// Browser entry for the free practice pages. Bundles LogiCubed's pure engine (no React) as window.LC.
import { GENERATORS } from '@lc/engine/registry';
import { TRICKS, CHAPTER_TRICKS } from '@lc/content/tricks';

const g = globalThis as unknown as { LC: unknown };
g.LC = {
  generate(chapterId: string, seed: number, difficulty: 1 | 2 | 3 | 4 | 5, subtype?: string) {
    const gen = GENERATORS[chapterId];
    if (!gen) throw new Error('Unknown chapter ' + chapterId);
    return gen.generate({ seed, difficulty, subtype });
  },
  subtypes: (chapterId: string) => GENERATORS[chapterId]?.subtypes ?? [],
  tricks: TRICKS,
  chapterTricks: CHAPTER_TRICKS,
};
