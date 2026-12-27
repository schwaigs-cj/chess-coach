import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Every screen takes its colours, sizes and gaps from theme.ts.
const FILES = [
  'app/_layout.tsx',
  'app/accounts.tsx',
  'app/game/[id].tsx',
  'app/game/full/[id].tsx',
  'app/games.tsx',
  'app/index.tsx',
  'app/insights.tsx',
  'app/menu.tsx',
  'app/placement.tsx',
  'app/plan.tsx',
  'app/play.tsx',
  'app/privacy.tsx',
  'app/settings.tsx',
  'app/sign-in.tsx',
  'app/train/endgame/[id].tsx',
  'app/train/endgames.tsx',
  'app/train/lesson.tsx',
  'app/train/lessons.tsx',
  'app/train/mistakes.tsx',
  'app/train/opening/[id].tsx',
  'app/train/openings.tsx',
  'app/train/puzzles.tsx',
  'app/train/technique/[id].tsx',
  'app/welcome.tsx',
  'components/AnalyseButtons.tsx',
  'components/BoardPicker.tsx',
  'components/Button.tsx',
  'components/Card.tsx',
  'components/Chip.tsx',
  'components/CoachBubble.tsx',
  'components/CoachNote.tsx',
  'components/DeepAnalysis.tsx',
  'components/EvalGraph.tsx',
  'components/Field.tsx',
  'components/GameVsBot.tsx',
  'components/Icon.tsx',
  'components/KeyMoment.tsx',
  'components/LessonBits.tsx',
  'components/MiniBoard.tsx',
  'components/PositionRow.tsx',
  'components/Poster.tsx',
  'components/PuzzleBoard.tsx',
  'components/RatingBar.tsx',
  'components/ReviewCoach.tsx',
  'components/Rocket.tsx',
  'components/PieceTile.tsx',
  'components/Screen.tsx',
  'components/Stats.tsx',
  'components/TextLink.tsx',
  'components/Txt.tsx',
  'components/tourSteps.ts',
];

const COLOUR = /['"`](#[0-9a-f]{3,8}|rgba?\([^)]*\))['"`]/gi;
const NUMBER = /\b(font\w*Size|fontSize|lineHeight|borderRadius|gap|rowGap|columnGap|(?:padding|margin)\w*): *-?[1-9]\d*/g;

describe('design tokens', () => {
  it.each(FILES)('%s has no one-off colours or sizes', (file) => {
    const source = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
    expect([...source.matchAll(COLOUR), ...source.matchAll(NUMBER)].map((m) => m[0])).toEqual([]);
  });
});
