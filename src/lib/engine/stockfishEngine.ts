import { Chess } from 'chess.js';
import { openStockfishChannel, type UciChannel } from './channel';
import type { Engine, EngineMove, EngineOptions, Evaluation } from './types';

// Stockfish over UCI. On the web it runs in a Web Worker; on iPhone it runs in
// a worker inside a hidden WebView. Either way it arrives as a UciChannel.

/** Lowest strength Stockfish's own limiter supports. */
const MIN_UCI_ELO = 1320;
const MAX_UCI_ELO = 3190;
/** Retries for a search interrupted by the engine being restarted. */
const MAX_RESTARTS = 2;

type SearchResult = { best: string | null; scoreCp: number; mateIn?: number };

function parseUciMove(uci: string): EngineMove {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

/** Thrown into in-flight searches when the engine process was restarted. */
class EngineRestarted extends Error {}

export class StockfishEngine implements Engine {
  readonly name = 'Stockfish';
  private channel: UciChannel;
  private listeners = new Set<(line: string) => void>();
  private rejecters = new Set<(error: Error) => void>();
  /** Resolves once the engine has answered the UCI handshake. */
  private ready: Promise<void>;
  /** Commands run one at a time; each waits for the previous to finish. */
  private queue: Promise<unknown>;

  constructor(channel: UciChannel = openStockfishChannel()) {
    this.channel = channel;
    channel.onLine((line) => {
      for (const listener of [...this.listeners]) listener(line);
    });
    channel.onRestart(() => {
      const error = new EngineRestarted('Engine restarted');
      for (const reject of [...this.rejecters]) reject(error);
      this.listeners.clear();
      this.rejecters.clear();
      this.ready = this.handshake();
    });
    this.ready = this.handshake();
    this.queue = this.ready;
  }

  private handshake() {
    const ready = this.sendAndWait('uci', (l) => l === 'uciok').then(() =>
      this.sendAndWait('isready', (l) => l === 'readyok'),
    );
    // A restart during the handshake is handled by the next handshake.
    ready.catch(() => {});
    return ready;
  }

  private send(command: string) {
    this.channel.send(command);
  }

  private sendAndWait(command: string, done: (line: string) => boolean, onLine?: (line: string) => void) {
    return new Promise<void>((resolve, reject) => {
      const finish = () => {
        this.listeners.delete(listener);
        this.rejecters.delete(reject);
      };
      const listener = (line: string) => {
        onLine?.(line);
        if (done(line)) {
          finish();
          resolve();
        }
      };
      this.listeners.add(listener);
      this.rejecters.add(reject);
      this.send(command);
    });
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const attempt = async (): Promise<T> => {
      for (let restarts = 0; ; restarts++) {
        try {
          await this.ready;
          return await job();
        } catch (error) {
          if (!(error instanceof EngineRestarted) || restarts >= MAX_RESTARTS) throw error;
        }
      }
    };
    const run = this.queue.then(attempt, attempt);
    this.queue = run.catch(() => {});
    return run;
  }

  private async search(fen: string, go: string): Promise<SearchResult> {
    const result: SearchResult = { best: null, scoreCp: 0 };
    this.send(`position fen ${fen}`);
    await this.sendAndWait(
      go,
      (line) => line.startsWith('bestmove'),
      (line) => {
        if (line.startsWith('info') && line.includes(' score ')) {
          const cp = line.match(/score cp (-?\d+)/);
          const mate = line.match(/score mate (-?\d+)/);
          if (cp) {
            result.scoreCp = Number(cp[1]);
            result.mateIn = undefined;
          } else if (mate) {
            result.mateIn = Number(mate[1]);
            result.scoreCp = result.mateIn > 0 ? 10_000 : -10_000;
          }
        } else if (line.startsWith('bestmove')) {
          const move = line.split(' ')[1];
          result.best = move && move !== '(none)' ? move : null;
        }
      },
    );
    return result;
  }

  bestMove(fen: string, options?: EngineOptions) {
    return this.enqueue(async () => {
      const elo = options?.elo;
      if (elo === undefined) {
        this.send('setoption name UCI_LimitStrength value false');
        this.send('setoption name Skill Level value 20');
        const { best } = await this.search(fen, `go depth ${options?.depth ?? 12}`);
        return best ? parseUciMove(best) : null;
      }

      if (elo >= MIN_UCI_ELO) {
        this.send('setoption name Skill Level value 20');
        this.send('setoption name UCI_LimitStrength value true');
        this.send(`setoption name UCI_Elo value ${Math.min(Math.round(elo), MAX_UCI_ELO)}`);
        const { best } = await this.search(fen, 'go movetime 300');
        return best ? parseUciMove(best) : null;
      }

      // Below Stockfish's floor: weakest setting at depth 1, plus a share of
      // completely random moves that grows as the target rating drops. This is
      // an approximation, not a calibrated rating.
      const randomShare = Math.min(0.7, (MIN_UCI_ELO - elo) / 1400);
      if (Math.random() < randomShare) {
        const moves = new Chess(fen).moves({ verbose: true });
        const pick = moves[Math.floor(Math.random() * moves.length)];
        return pick ? { from: pick.from, to: pick.to, promotion: pick.promotion } : null;
      }
      this.send('setoption name UCI_LimitStrength value false');
      this.send('setoption name Skill Level value 0');
      const { best } = await this.search(fen, 'go depth 1');
      return best ? parseUciMove(best) : null;
    });
  }

  evaluate(fen: string, options?: EngineOptions): Promise<Evaluation> {
    return this.enqueue(async () => {
      this.send('setoption name UCI_LimitStrength value false');
      this.send('setoption name Skill Level value 20');
      const { best, scoreCp, mateIn } = await this.search(fen, `go depth ${options?.depth ?? 12}`);
      // The engine scores from the side to move; report from White's side.
      const sign = fen.split(' ')[1] === 'b' ? -1 : 1;
      return {
        scoreCp: scoreCp * sign,
        mateIn: mateIn === undefined ? undefined : mateIn * sign,
        bestMove: best ? parseUciMove(best) : undefined,
      };
    });
  }

  dispose() {
    this.listeners.clear();
    this.rejecters.clear();
    this.channel.close();
  }
}
