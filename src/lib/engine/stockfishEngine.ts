import { Chess } from 'chess.js';
import Constants from 'expo-constants';
import type { Engine, EngineMove, EngineOptions, Evaluation } from './types';

// Stockfish running in a Web Worker (web only). The worker script and its
// .wasm file are served from public/stockfish/ (see scripts/copy-engine.mjs).

// Prefixed with the web build's base path so it also works under a subpath.
const BASE_URL = Constants.expoConfig?.experiments?.baseUrl ?? '';
const WORKER_URL = `${BASE_URL}/stockfish/stockfish.js`;
/** Lowest strength Stockfish's own limiter supports. */
const MIN_UCI_ELO = 1320;
const MAX_UCI_ELO = 3190;

type SearchResult = { best: string | null; scoreCp: number; mateIn?: number };

function parseUciMove(uci: string): EngineMove {
  return { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] };
}

export class StockfishEngine implements Engine {
  readonly name = 'Stockfish';
  private worker: Worker;
  private listeners = new Set<(line: string) => void>();
  /** Commands run one at a time; each waits for the previous to finish. */
  private queue: Promise<unknown>;

  constructor() {
    this.worker = new Worker(WORKER_URL);
    this.worker.onmessage = (event) => {
      const line = String(event.data);
      for (const listener of [...this.listeners]) listener(line);
    };
    this.queue = this.sendAndWait('uci', (l) => l === 'uciok').then(() =>
      this.sendAndWait('isready', (l) => l === 'readyok'),
    );
  }

  private send(command: string) {
    this.worker.postMessage(command);
  }

  private sendAndWait(command: string, done: (line: string) => boolean, onLine?: (line: string) => void) {
    return new Promise<void>((resolve) => {
      const listener = (line: string) => {
        onLine?.(line);
        if (done(line)) {
          this.listeners.delete(listener);
          resolve();
        }
      };
      this.listeners.add(listener);
      this.send(command);
    });
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job, job);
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
    this.worker.terminate();
  }
}
