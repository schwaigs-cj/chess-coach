import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { Piece } from './Piece';
import { theme } from '../lib/theme';

export type BoardMove = { from: Square; to: Square; promotion?: 'q' };

type Props = {
  fen: string;
  size: number;
  /** Which side sits at the bottom. */
  orientation?: Color;
  /** Side the user may move; omit to make the board read-only. */
  playerColor?: Color;
  lastMove?: { from: string; to: string };
  onMove?: (move: BoardMove) => void;
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const SLIDE_MS = 240;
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

export function Chessboard({ fen, size, orientation = 'w', playerColor, lastMove, onMove }: Props) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<Square | null>(null);
  useEffect(() => setSelected(null), [fen]);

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

  const canMove = playerColor !== undefined && chess.turn() === playerColor && !chess.isGameOver();
  const targets = useMemo(
    () => (selected ? chess.moves({ square: selected, verbose: true }) : []),
    [chess, selected],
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
    if (!canMove) return;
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
    <View style={[styles.board, { width: size, height: size }]}>
      {ranks.map((rank, r) => (
        <View key={rank} style={styles.row}>
          {files.map((file, f) => {
            const square = `${file}${rank}` as Square;
            const dark = (FILES.indexOf(file) + rank) % 2 === 1;
            const target = targets.find((m) => m.to === square);
            const isCapture = target && (chess.get(square) || target.isEnPassant());
            const labelColor = dark ? theme.board.light : theme.board.dark;
            const overlay =
              square === checkedKing
                ? theme.board.check
                : square === selected
                  ? theme.board.selected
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
                  backgroundColor: dark ? theme.board.dark : theme.board.light,
                }}
              >
                {overlay && <View style={[StyleSheet.absoluteFill, { backgroundColor: overlay }]} />}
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
                              borderWidth: sq * 0.08,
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
    </View>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: 4, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  label: { position: 'absolute', fontWeight: '700' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
