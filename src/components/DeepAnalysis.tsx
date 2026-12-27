import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import {
  gamesUntilFirst,
  loadDeepAnalysis,
  refreshStatus,
  requestDeepAnalysis,
  type DeepAnalysis as Saved,
} from '../lib/coach/deepAnalysis';
import { supabase } from '../lib/supabase';
import { theme } from '../lib/theme';
import { Card } from './Card';
import { TextLink } from './TextLink';
import { Txt } from './Txt';

type Props = { games: number; payload: unknown };
type Refresh = ReturnType<typeof refreshStatus>;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The AI coach's deep analysis of the player's tendencies. Saved to their
 * account, so it is shown without a new request until a refresh is due.
 * Appears only for signed-in users.
 */
export function DeepAnalysis({ games, payload }: Props) {
  const { session } = useAuth();
  const signedIn = Boolean(supabase && session);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [refresh, setRefresh] = useState<Refresh | null>(null);
  const [status, setStatus] = useState<'loading' | 'idle' | 'asking'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    loadDeepAnalysis()
      .catch(() => null)
      .then((found) => {
        if (!live) return;
        setSaved(found);
        setRefresh(found ? refreshStatus(found, games, Date.now()) : null);
        setStatus('idle');
      });
    return () => {
      live = false;
    };
  }, [signedIn, games]);

  if (!signedIn || status === 'loading') return null;

  async function ask() {
    setStatus('asking');
    setError(null);
    try {
      const fresh = await requestDeepAnalysis(payload);
      setSaved(fresh);
      setRefresh(refreshStatus(fresh, games, Date.now()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The AI coach is unavailable right now.');
    }
    setStatus('idle');
  }

  const waiting = gamesUntilFirst(games);
  const link = (label: string) => (
    <TextLink
      title={status === 'asking' ? 'The AI coach is studying your games…' : label}
      onPress={ask}
      disabled={status === 'asking'}
    />
  );

  return (
    <Card testID="deep-analysis">
      <Txt variant="heading">What the AI coach sees</Txt>
      {saved ? (
        <>
          <Txt>{saved.text}</Txt>
          <Txt variant="small" color={theme.textDim}>
            Based on {plural(saved.games, 'game')}, {new Date(saved.createdAt).toLocaleDateString()}.{' '}
            {refresh?.ready
              ? ''
              : refresh && refresh.gamesLeft > 0
                ? `Refreshes after ${plural(refresh.gamesLeft, 'more analysed game')}.`
                : refresh
                  ? `Can be refreshed in ${plural(refresh.daysLeft, 'day')}.`
                  : ''}
          </Txt>
          {refresh?.ready && link('Refresh with your new games')}
        </>
      ) : waiting > 0 ? (
        <Txt color={theme.textDim}>
          Ready once {plural(waiting, 'more game')} {waiting === 1 ? 'has' : 'have'} been analysed.
        </Txt>
      ) : (
        link('Get your deep analysis')
      )}
      {error && <Txt color={theme.danger}>{error}</Txt>}
    </Card>
  );
}
