import { closeWorker, openWorker, sendToWorker } from './native/bridge';
import type { UciChannel } from './channel';

export type { UciChannel } from './channel';

// iPhone: Stockfish runs in a hidden WebView mounted by <EngineHost /> in the
// root layout. Commands sent before the WebView is ready are queued.
export const stockfishAvailable = true;

export function openStockfishChannel(): UciChannel {
  const lineListeners: ((line: string) => void)[] = [];
  const restartListeners: (() => void)[] = [];
  const id = openWorker({
    line: (line) => {
      for (const listener of lineListeners) listener(line);
    },
    restart: () => {
      for (const listener of restartListeners) listener();
    },
  });
  return {
    send: (command) => sendToWorker(id, command),
    onLine: (listener) => lineListeners.push(listener),
    onRestart: (listener) => restartListeners.push(listener),
    close: () => closeWorker(id),
  };
}
