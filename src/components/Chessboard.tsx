import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { BoardArrows, MARK_COLOR, type Arrow, type Tone } from './BoardArrows';
import { Piece } from './Piece';
import { useBoardColor } from '../lib/boardColor';
import { theme } from '../lib/theme';

export type BoardMove = { from: Square; to: Square; promotion?: 'q' };

type Props = {
  fen: string;
  size: number;
  /** Which side sits at the bottom. */
  orientation?: Color;
  /** Side the user may move; omit to make the board read-only. */
  playerColor?: Color;
  /** Stops all piece input (e.g. once the game is over). Planning marks still work. */
  disabled?: boolean;
  lastMove?: { from: string; to: string };
  onMove?: (move: BoardMove) => void;
  /** A move queued during the opponent's turn. Passing `onPremove` enables premoves. */
  premove?: { from: string; to: string } | null;
  onPremove?: (move: { from: Square; to: Square } | null) => void;
  /** Arrows drawn by the app itself, e.g. the engine's suggested move. */
  hints?: Arrow[];
  /** A small marker in the corner of one square, e.g. a move's review label. */
  badge?: { square: string; text: string; color: string };
  /** Squares the app wants to point at without giving a move away, e.g. a lesson hint. */
  highlights?: string[];
  /** A region to tint, e.g. the squares a lone king is boxed into. */
  zone?: string[];
};

/**
 * Whether a piece could ever travel from one square to another, ignoring what
 * is in the way. Premoves are allowed to any such square, because the position
 * will have changed by the time they are played.
 */
function reachable(type: PieceSymbol, color: Color, from: string, to: string) {
  const df = to.charCodeAt(0) - from.charCodeAt(0);
  const dr = Number(to[1]) - Number(from[1]);
  const [adf, adr] = [Math.abs(df), Math.abs(dr)];
  if (adf === 0 && adr === 0) return false;
  switch (type) {
    case 'p': {
      const forward = color === 'w' ? 1 : -1;
      const home = color === 'w' ? '2' : '7';
      return (dr === forward && adf <= 1) || (df === 0 && dr === 2 * forward && from[1] === home);
    }
    case 'n':
      return (adf === 1 && adr === 2) || (adf === 2 && adr === 1);
    case 'b':
      return adf === adr;
    case 'r':
      return adf === 0 || adr === 0;
    case 'q':
      return adf === adr || adf === 0 || adr === 0;
    case 'k':
      return Math.max(adf, adr) === 1 || (adr === 0 && adf === 2 && from[0] === 'e');
  }
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const SLIDE_MS = 240;
/** The "box" tint: a soft version of the red planning mark. */
const ZONE_COLOR = 'rgba(235, 97, 80, 0.38)';
const FADE_MS = 140;
const NATIVE_DRIVER = Platform.OS !== 'web';

// ── Piece identity ──────────────────────────────────────────────────────────
// Pieces keep a stable id from one position to the next so each one can slide
// from its old square to its new one instead of being redrawn in place.

type TrackedPiece = {
  id: number;
  type: PieceSymbol;
  color: Color;
  square: Square;
  /** Moved in the latest position change, so it draws on top while sliding. */
  moved: boolean;
  /** Captured: fades out, then is dropped. */
  dying: boolean;
};

let nextPieceId = 1;

const fileOf = (s: string) => s.charCodeAt(0) - 97;
const rankOf = (s: string) => Number(s[1]) - 1;
const distance = (a: string, b: string) =>
  Math.abs(fileOf(a) - fileOf(b)) + Math.abs(rankOf(a) - rankOf(b));

function reconcile(prev: TrackedPiece[], chess: Chess): TrackedPiece[] {
  const alive = prev.filter((p) => !p.dying);
  const used = new Set<number>();
  const result: TrackedPiece[] = [];
  const unplaced: { type: PieceSymbol; color: Color; square: Square }[] = [];

  for (const row of chess.board())
    for (const n of row) {
      if (!n) continue;
      const same = alive.find(
        (p) => !used.has(p.id) && p.square === n.square && p.type === n.type && p.color === n.color,
      );
      if (same) {
        used.add(same.id);
        result.push(same.moved ? { ...same, moved: false } : same);
      } else unplaced.push(n);
    }

  for (const n of unplaced) {
    const nearest = (type: PieceSymbol) =>
      alive
        .filter((p) => !used.has(p.id) && p.color === n.color && p.type === type)
        .sort((a, b) => distance(a.square, n.square) - distance(b.square, n.square))[0];
    // A piece of the same kind moved here, or a pawn promoted into it.
    const source = nearest(n.type) ?? (n.type !== 'p' ? nearest('p') : undefined);
    if (source) {
      used.add(source.id);
      result.push({ ...source, type: n.type, square: n.square, moved: true });
    } else {
      result.push({ id: nextPieceId++, ...n, moved: false, dying: false });
    }
  }

  for (const p of alive) if (!used.has(p.id)) result.push({ ...p, moved: false, dying: true });
  return result;
}

function PieceView({ piece, sq, orientation }: { piece: TrackedPiece; sq: number; orientation: Color }) {
  const col = orientation === 'w' ? fileOf(piece.square) : 7 - fileOf(piece.square);
  const row = orientation === 'w' ? 7 - rankOf(piece.square) : rankOf(piece.square);
  const x = col * sq;
  const y = row * sq;

  const position = useRef(new Animated.ValueXY({ x, y })).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const layout = useRef({ sq, orientation });

  useEffect(() => {
    // A resize or board flip is not a move: jump, don't slide.
    if (layout.current.sq !== sq || layout.current.orientation !== orientation) {
      layout.current = { sq, orientation };
      position.setValue({ x, y });
      return;
    }
    Animated.timing(position, {
      toValue: { x, y },
      duration: SLIDE_MS,
      easing: Easing.bezier(0.22, 0.61, 0.36, 1),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [x, y, sq, orientation, position]);

  useEffect(() => {
    if (!piece.dying) return;
    // Wait for the capturing piece to arrive before fading out.
    Animated.timing(opacity, {
      toValue: 0,
      delay: SLIDE_MS - FADE_MS,
      duration: FADE_MS,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [piece.dying, opacity]);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: sq,
        height: sq,
        zIndex: piece.moved ? 2 : 1,
        opacity,
        transform: position.getTranslateTransform(),
      }}
    >
      <Piece type={piece.type} color={piece.color} size={sq} />
    </Animated.View>
  );
}

// ── Board ───────────────────────────────────────────────────────────────────

export function Chessboard({
  fen,
  size,
  orientation = 'w',
  playerColor,
  disabled,
  lastMove,
  onMove,
  premove,
  onPremove,
  hints,
  badge,
  highlights,
  zone,
}: Props) {
  const squares = theme.boards[useBoardColor()];
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<Square | null>(null);

  // Planning marks (web): right-click a square to highlight it, right-drag to
  // draw an arrow. Shift, Alt and Ctrl pick other colours. A left click or a
  // new position clears them.
  const [marks, setMarks] = useState<Record<string, Tone>>({});
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [drag, setDrag] = useState<Arrow | null>(null);
  const boardRef = useRef<React.ComponentRef<typeof View>>(null);
  const geometry = useRef({ size, orientation });
  geometry.current = { size, orientation };

  const cancelPremove = useRef(() => {});
  cancelPremove.current = () => {
    if (premove) onPremove?.(null);
  };

  useEffect(() => {
    // Keep a piece picked up during the opponent's turn selected once it's ours to move.
    setSelected((sq) => (sq && chess.get(sq)?.color === playerColor ? sq : null));
    setMarks((m) => (Object.keys(m).length ? {} : m));
    setArrows((a) => (a.length ? [] : a));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fen]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = boardRef.current as unknown as HTMLElement | null;
    if (!el) return;

    const squareAt = (e: MouseEvent): string | null => {
      const rect = el.getBoundingClientRect();
      const cell = geometry.current.size / 8;
      const col = Math.floor((e.clientX - rect.left) / cell);
      const row = Math.floor((e.clientY - rect.top) / cell);
      if (col < 0 || col > 7 || row < 0 || row > 7) return null;
      const white = geometry.current.orientation === 'w';
      return FILES[white ? col : 7 - col] + (white ? 8 - row : row + 1);
    };
    const toneOf = (e: MouseEvent): Tone =>
      e.shiftKey ? 'best' : e.altKey ? 'blue' : e.ctrlKey ? 'alt' : 'default';

    let start: { square: string; tone: Tone } | null = null;

    const onDown = (e: MouseEvent) => {
      if (e.button === 0 && !e.ctrlKey) {
        setMarks((m) => (Object.keys(m).length ? {} : m));
        setArrows((a) => (a.length ? [] : a));
        return;
      }
      if (e.button !== 2 && !(e.button === 0 && e.ctrlKey)) return;
      const square = squareAt(e);
      if (!square) return;
      e.preventDefault();
      cancelPremove.current();
      start = { square, tone: toneOf(e) };
    };
    const onMove = (e: MouseEvent) => {
      if (!start) return;
      const square = squareAt(e);
      const from = start;
      setDrag((d) => {
        if (!square || square === from.square) return d ? null : d;
        return d?.to === square ? d : { from: from.square, to: square, tone: from.tone };
      });
    };
    const onUp = (e: MouseEvent) => {
      if (!start) return;
      const { square: from, tone } = start;
      start = null;
      setDrag(null);
      const to = squareAt(e);
      if (!to) return;
      if (to === from) {
        setMarks((m) => {
          const next = { ...m };
          if (next[from] === tone) delete next[from];
          else next[from] = tone;
          return next;
        });
      } else {
        setArrows((list) => {
          const same = list.find((a) => a.from === from && a.to === to);
          const rest = list.filter((a) => a !== same);
          return same?.tone === tone ? rest : [...rest, { from, to, tone }];
        });
      }
    };
    const onMenu = (e: MouseEvent) => e.preventDefault();

    el.addEventListener('mousedown', onDown);
    el.addEventListener('contextmenu', onMenu);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      el.removeEventListener('mousedown', onDown);
      el.removeEventListener('contextmenu', onMenu);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const tracked = useRef<TrackedPiece[]>([]);
  const [, redraw] = useState(0);
  const pieces = useMemo(() => (tracked.current = reconcile(tracked.current, chess)), [chess]);
  useEffect(() => {
    if (!pieces.some((p) => p.dying)) return;
    const timer = setTimeout(() => {
      tracked.current = tracked.current.filter((p) => !p.dying);
      redraw((n) => n + 1);
    }, SLIDE_MS + 60);
    return () => clearTimeout(timer);
  }, [pieces]);

  const active = playerColor !== undefined && !disabled && !chess.isGameOver();
  // A piece you'd picked up is put down once you can't move, such as when the answer is shown.
  useEffect(() => {
    if (!active) setSelected(null);
  }, [active]);
  const myTurn = active && chess.turn() === playerColor;
  const premoving = active && !myTurn && onPremove !== undefined;
  const targets = useMemo(
    () => (selected && myTurn ? chess.moves({ square: selected, verbose: true }) : []),
    [chess, selected, myTurn],
  );

  const checkedKing = useMemo(() => {
    if (!chess.isCheck()) return null;
    for (const row of chess.board())
      for (const p of row) if (p && p.type === 'k' && p.color === chess.turn()) return p.square;
    return null;
  }, [chess]);

  const sq = size / 8;
  const ranks = orientation === 'w' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
  const files = orientation === 'w' ? FILES : [...FILES].reverse();

  function press(square: Square) {
    if (premoving) {
      const held = selected ? chess.get(selected) : undefined;
      if (selected && held && reachable(held.type, held.color, selected, square)) {
        onPremove?.({ from: selected, to: square });
        setSelected(null);
        return;
      }
      if (premove) onPremove?.(null);
      const piece = chess.get(square);
      setSelected(piece && piece.color === playerColor && square !== selected ? square : null);
      return;
    }
    if (!myTurn) return;
    const target = targets.find((m) => m.to === square);
    if (target) {
      // Promotions auto-queen for now; a picker comes later.
      onMove?.({ from: target.from, to: target.to, promotion: target.promotion ? 'q' : undefined });
      return;
    }
    const piece = chess.get(square);
    setSelected(piece && piece.color === playerColor && square !== selected ? square : null);
  }

  return (
    <View ref={boardRef} style={[styles.board, { width: size, height: size }]}>
      {ranks.map((rank, r) => (
        <View key={rank} style={styles.row}>
          {files.map((file, f) => {
            const square = `${file}${rank}` as Square;
            const dark = (FILES.indexOf(file) + rank) % 2 === 1;
            const target = targets.find((m) => m.to === square);
            const isCapture = target && (chess.get(square) || target.isEnPassant());
            const labelColor = dark ? squares.light : squares.dark;
            const overlay =
              square === checkedKing
                ? theme.board.check
                : square === selected
                  ? theme.board.selected
                  : premove && (square === premove.from || square === premove.to)
                    ? theme.board.premove
                    : lastMove && (square === lastMove.from || square === lastMove.to)
                      ? theme.board.lastMove
                      : null;
            return (
              <Pressable
                key={square}
                onPress={() => press(square)}
                accessibilityLabel={square}
                testID={`sq-${square}`}
                style={{
                  width: sq,
                  height: sq,
                  backgroundColor: dark ? squares.dark : squares.light,
                }}
              >
                {overlay && <View style={[StyleSheet.absoluteFill, { backgroundColor: overlay }]} />}
                {zone?.includes(square) && (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: ZONE_COLOR }]} testID={`zone-${square}`} />
                )}
                {highlights?.includes(square) && (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: MARK_COLOR.best }]} testID={`highlight-${square}`} />
                )}
                {marks[square] && (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: MARK_COLOR[marks[square]] }]} />
                )}
                {f === 7 && (
                  <Text style={[styles.label, { color: labelColor, top: 2, right: 3, fontSize: sq * 0.18 }]}>
                    {rank}
                  </Text>
                )}
                {r === 7 && (
                  <Text style={[styles.label, { color: labelColor, bottom: 1, left: 3, fontSize: sq * 0.18 }]}>
                    {file}
                  </Text>
                )}
                {target && (
                  <View style={styles.center} pointerEvents="none">
                    <View
                      style={
                        isCapture
                          ? {
                              width: sq,
                              height: sq,
                              borderRadius: sq,
                              borderWidth: sq * 0.1,
                              borderColor: theme.board.hint,
                            }
                          : {
                              width: sq * 0.28,
                              height: sq * 0.28,
                              borderRadius: sq,
                              backgroundColor: theme.board.hint,
                            }
                      }
                    />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {pieces.map((piece) => (
          <PieceView key={piece.id} piece={piece} sq={sq} orientation={orientation} />
        ))}
      </View>
      <BoardArrows
        arrows={[...(hints ?? []), ...arrows, ...(drag ? [drag] : [])].filter(
          // Later arrows win when two share the same squares.
          (a, i, list) => list.findLastIndex((b) => b.from === a.from && b.to === a.to) === i,
        )}
        size={size}
        orientation={orientation}
      />
      {badge && <SquareBadge {...badge} sq={sq} orientation={orientation} />}
    </View>
  );
}

function SquareBadge({
  square,
  text,
  color,
  sq,
  orientation,
}: {
  square: string;
  text: string;
  color: string;
  sq: number;
  orientation: Color;
}) {
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]) - 1;
  const col = orientation === 'w' ? file : 7 - file;
  const row = orientation === 'w' ? 7 - rank : rank;
  const d = Math.max(16, sq * 0.38);
  return (
    <View
      pointerEvents="none"
      testID="move-badge"
      style={[
        styles.badge,
        {
          width: d,
          height: d,
          borderRadius: d / 2,
          backgroundColor: color,
          left: Math.min((col + 1) * sq - d * 0.8, 8 * sq - d),
          top: Math.max(0, row * sq - d * 0.2),
        },
      ]}
    >
      <Text style={[styles.badgeText, { fontSize: d * (text.length > 1 ? 0.48 : 0.6) }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: 4, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  label: { position: 'absolute', fontWeight: '700' },
  badge: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  badgeText: { color: '#ffffff', fontWeight: '900', textAlign: 'center' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
