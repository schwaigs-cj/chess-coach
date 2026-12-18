import Constants from 'expo-constants';

/**
 * A line-based connection to one running Stockfish process. The web build
 * talks to a Web Worker directly; the iPhone build talks to a worker inside a
 * hidden WebView (see channel.native.ts). StockfishEngine only sees this.
 */
export type UciChannel = {
  send(command: string): void;
  /** Called with each line the engine prints. */
  onLine(listener: (line: string) => void): void;
  /** Called if the engine died and was restarted; in-flight searches are lost. */
  onRestart(listener: () => void): void;
  close(): void;
};

// Prefixed with the web build's base path so it also works under a subpath.
const BASE_URL = Constants.expoConfig?.experiments?.baseUrl ?? '';
const WORKER_URL = `${BASE_URL}/stockfish/stockfish.js`;

/** Whether this platform can run Stockfish. Web: yes, where Web Workers exist. */
export const stockfishAvailable = typeof Worker !== 'undefined';

export function openStockfishChannel(): UciChannel {
  const worker = new Worker(WORKER_URL);
  const lineListeners: ((line: string) => void)[] = [];
  worker.onmessage = (event) => {
    if (typeof event.data !== 'string') return;
    for (const listener of lineListeners) listener(event.data);
  };
  return {
    send: (command) => worker.postMessage(command),
    onLine: (listener) => lineListeners.push(listener),
    onRestart: () => {},
    close: () => worker.terminate(),
  };
}
