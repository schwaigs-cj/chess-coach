// Message routing between engine channels in the app and the Stockfish
// workers inside the hidden WebView. Plain TypeScript with no React Native
// imports, so it can be unit tested.

export type HostMessage =
  | { type: 'spawn'; id: number }
  | { type: 'cmd'; id: number; cmd: string }
  | { type: 'kill'; id: number };

type Handlers = { line: (line: string) => void; restart: () => void };

let nextId = 1;
const workers = new Map<number, Handlers>();
/** Delivers a message to the WebView; null while the page is loading. */
let deliver: ((message: HostMessage) => void) | null = null;
/** Messages sent while the page wasn't ready, replayed once it is. */
let backlog: HostMessage[] = [];

function post(message: HostMessage) {
  if (deliver) deliver(message);
  else backlog.push(message);
}

export function openWorker(handlers: Handlers): number {
  const id = nextId++;
  workers.set(id, handlers);
  post({ type: 'spawn', id });
  return id;
}

export function sendToWorker(id: number, cmd: string) {
  if (workers.has(id)) post({ type: 'cmd', id, cmd });
}

export function closeWorker(id: number) {
  if (!workers.delete(id)) return;
  backlog = backlog.filter((m) => m.id !== id);
  post({ type: 'kill', id });
}

/** The WebView page finished loading and can take messages. */
export function hostReady(send: (message: HostMessage) => void) {
  deliver = send;
  const queued = backlog;
  backlog = [];
  for (const message of queued) send(message);
}

/**
 * The WebView went away (iOS reclaimed its process, or the host unmounted).
 * Every live worker is respawned when the next page is ready, and its channel
 * is told so it can redo the UCI handshake and retry its search.
 */
export function hostLost() {
  deliver = null;
  backlog = [...workers.keys()].map((id) => ({ type: 'spawn', id }) as HostMessage);
  for (const handlers of workers.values()) handlers.restart();
}

/** A single worker crashed: start a fresh one under the same id. */
function restartWorker(id: number) {
  const handlers = workers.get(id);
  if (!handlers) return;
  post({ type: 'spawn', id });
  handlers.restart();
}

/** Handles one raw message posted by the WebView page. */
export function receive(raw: string): 'ready' | { fatal: string } | null {
  let data: { ready?: boolean; fatal?: string; id?: number; line?: string; error?: string };
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (data.ready) return 'ready';
  if (data.fatal) return { fatal: data.fatal };
  if (typeof data.id !== 'number') return null;
  if (typeof data.line === 'string') workers.get(data.id)?.line(data.line);
  else if (data.error !== undefined) restartWorker(data.id);
  return null;
}

/** For tests only. */
export function resetBridge() {
  nextId = 1;
  workers.clear();
  deliver = null;
  backlog = [];
}
