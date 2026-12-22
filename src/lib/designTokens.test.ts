import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Home, Puzzles and Game Review take every colour, size and gap from theme.ts.
const FILES = [
  'app/index.tsx',
  'app/welcome.tsx',
  'app/menu.tsx',
  'app/train/puzzles.tsx',
  'app/game/[id].tsx',
  'app/game/full/[id].tsx',
  'components/Button.tsx',
  'components/Card.tsx',
  'components/Chip.tsx',
  'components/CoachBubble.tsx',
  'components/CoachNote.tsx',
  'components/EvalGraph.tsx',
  'components/KeyMoment.tsx',
  'components/FeatureTile.tsx',
  'components/PuzzleBoard.tsx',
  'components/Rocket.tsx',
  'components/Sky.tsx',
  'components/tourSteps.ts',
  'components/ReviewCoach.tsx',
  'components/Txt.tsx',
];

const COLOUR = /['"`](#[0-9a-f]{3,8}|rgba?\([^)]*\))['"`]/gi;
const NUMBER = /\b(font\w*Size|fontSize|lineHeight|borderRadius|gap|rowGap|columnGap|(?:padding|margin)\w*): *-?[1-9]\d*/g;

describe('design tokens', () => {
  it.each(FILES)('%s has no one-off colours or sizes', (file) => {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    expect([...source.matchAll(COLOUR), ...source.matchAll(NUMBER)].map((m) => m[0])).toEqual([]);
  });
});
