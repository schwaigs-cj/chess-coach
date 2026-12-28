import { describe, expect, it } from 'vitest';
import { font, type } from './theme';

/**
 * Gabarito's own measurements, as a share of the font size (from the font file).
 * iOS puts the baseline `DESCENT` above the bottom of the line and doesn't centre
 * the text when `lineHeight` is under `ASCENT + DESCENT`. Whatever then stands
 * above the line is cut off. Browsers centre it and draw it whole, so this bug
 * doesn't show on the web.
 */
const ASCENT = 0.94;
const DESCENT = 0.26;
/** The tallest thing we write: numbers, capitals, and small letters with accents ("Grünfeld"). */
const TALLEST = 0.773;

const styles = Object.entries(type).filter(([, s]) => 'fontFamily' in s && Object.values(font).includes(s.fontFamily));

describe('text fits its line on iPhone', () => {
  it.each(styles)('%s is not cut off at the top', (_, { fontSize, lineHeight }) => {
    const centred = Math.max(0, lineHeight - fontSize * (ASCENT + DESCENT)) / 2;
    const top = lineHeight - centred - fontSize * (DESCENT + TALLEST);
    expect(top).toBeGreaterThanOrEqual(0);
  });
});
