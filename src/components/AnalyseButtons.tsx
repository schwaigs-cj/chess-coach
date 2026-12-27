import { analysisAvailable, enqueueUnanalysed } from '../lib/analysis/queue';
import { RECENT_BATCH } from '../lib/analysis/recent';
import { Button } from './Button';

type Props = {
  /** Every imported game; the newest unanalysed ones go first. */
  games: readonly { id: string; playedAt: number }[];
  /** How many of those games still need analysing. */
  unanalysed: number;
  /** True when some games are already analysed, so the next batch is "more". */
  started: boolean;
  /** Style of the main button. */
  variant?: 'primary' | 'secondary';
  /** On an amber background. */
  onAccent?: boolean;
};

/**
 * Starts analysis. Big histories (thousands of games) would take hours, so
 * past one batch the main button only takes the most recent games and a
 * second button offers the whole lot.
 */
export function AnalyseButtons({ games, unanalysed, started, variant = 'primary', onAccent }: Props) {
  if (!analysisAvailable || unanalysed <= 0) return null;
  const plural = (n: number) => `${n.toLocaleString()} game${n === 1 ? '' : 's'}`;

  if (unanalysed <= RECENT_BATCH) {
    return <Button title={`Analyse ${plural(unanalysed)}`} variant={variant} onAccent={onAccent} onPress={() => enqueueUnanalysed(games)} />;
  }
  return (
    <>
      <Button
        title={started ? `Analyse ${RECENT_BATCH} more recent games` : `Analyse your last ${RECENT_BATCH} games`}
        variant={variant}
        onAccent={onAccent}
        onPress={() => enqueueUnanalysed(games, RECENT_BATCH)}
      />
      <Button
        title={`Analyse all ${plural(unanalysed)} (slow)`}
        variant="secondary"
        onAccent={onAccent}
        onPress={() => enqueueUnanalysed(games)}
      />
    </>
  );
}
