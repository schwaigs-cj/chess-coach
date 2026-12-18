import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UciChannel } from './channel';

// The web channel reads the base path from expo-constants, which pulls in React Native.
vi.mock('expo-constants', () => ({ default: { expoConfig: {} } }));
import { closeWorker, hostLost, hostReady, openWorker, receive, resetBridge, sendToWorker, type HostMessage } from './native/bridge';
import { StockfishEngine } from './stockfishEngine';

/** A pretend Stockfish that answers the handshake and any search instantly. */
function fakeChannel(options: { hangOnGo?: () => boolean } = {}) {
  let onLine: (line: string) => void = () => {};
  let onRestart: () => void = () => {};
  const sent: string[] = [];
  const reply = (line: string) => queueMicrotask(() => onLine(line));
  const channel: UciChannel = {
    send(command) {
      sent.push(command);
      if (command === 'uci') reply('uciok');
      else if (command === 'isready') reply('readyok');
      else if (command.startsWith('go') && !options.hangOnGo?.()) {
        reply('info depth 12 score cp 35 pv e2e4');
        reply('bestmove e2e4');
      }
    },
    onLine: (listener) => (onLine = listener),
    onRestart: (listener) => (onRestart = listener),
    close() {},
  };
  return { channel, sent, restart: () => onRestart() };
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('StockfishEngine over a channel', () => {
  it('evaluates after the UCI handshake', async () => {
    const { channel, sent } = fakeChannel();
    const result = await new StockfishEngine(channel).evaluate(START);
    expect(result).toEqual({ scoreCp: 35, mateIn: undefined, bestMove: { from: 'e2', to: 'e4', promotion: undefined } });
    expect(sent.slice(0, 2)).toEqual(['uci', 'isready']);
  });

  it('retries a search that was cut off by an engine restart', async () => {
    let hang = true;
    const fake = fakeChannel({ hangOnGo: () => hang });
    const engine = new StockfishEngine(fake.channel);
    const pending = engine.bestMove(START);
    await new Promise((r) => setTimeout(r, 0));
    hang = false;
    fake.restart();
    await expect(pending).resolves.toEqual({ from: 'e2', to: 'e4', promotion: undefined });
    // Handshake ran twice: once at start, once after the restart.
    expect(fake.sent.filter((c) => c === 'uci')).toHaveLength(2);
  });
});

describe('native engine bridge', () => {
  beforeEach(resetBridge);

  it('queues messages until the page is ready, then routes lines by worker', () => {
    const lines: string[] = [];
    const id = openWorker({ line: (l) => lines.push(l), restart: () => {} });
    sendToWorker(id, 'uci');
    const delivered: HostMessage[] = [];
    hostReady((m) => delivered.push(m));
    expect(delivered).toEqual([
      { type: 'spawn', id },
      { type: 'cmd', id, cmd: 'uci' },
    ]);
    expect(receive(JSON.stringify({ id, line: 'uciok' }))).toBeNull();
    expect(receive(JSON.stringify({ id: id + 1, line: 'not mine' }))).toBeNull();
    expect(lines).toEqual(['uciok']);
  });

  it('respawns every live worker when the page is lost', () => {
    let restarts = 0;
    const a = openWorker({ line: () => {}, restart: () => restarts++ });
    const b = openWorker({ line: () => {}, restart: () => restarts++ });
    closeWorker(b);
    hostReady(() => {});
    hostLost();
    expect(restarts).toBe(1);
    const delivered: HostMessage[] = [];
    hostReady((m) => delivered.push(m));
    expect(delivered).toEqual([{ type: 'spawn', id: a }]);
  });

  it('restarts a single worker that reports an error', () => {
    let restarts = 0;
    const id = openWorker({ line: () => {}, restart: () => restarts++ });
    const delivered: HostMessage[] = [];
    hostReady((m) => delivered.push(m));
    receive(JSON.stringify({ id, error: 'boom' }));
    expect(restarts).toBe(1);
    expect(delivered.at(-1)).toEqual({ type: 'spawn', id });
    expect(receive(JSON.stringify({ ready: true }))).toBe('ready');
  });
});
