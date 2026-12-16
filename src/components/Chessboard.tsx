import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Chess, type Color, type Square } from 'chess.js';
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

export function Chessboard({ fen, size, orientation = 'w', playerColor, lastMove, onMove }: Props) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const [selected, setSelected] = useState<Square | null>(null);
  useEffect(() => setSelected(null), [fen]);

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
            const piece = chess.get(square);
            const dark = (FILES.indexOf(file) + rank) % 2 === 1;
            const target = targets.find((m) => m.to === square);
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
                {f === 0 && (
                  <Text style={[styles.label, { color: labelColor, top: 2, left: 3, fontSize: sq * 0.2 }]}>
                    {rank}
                  </Text>
                )}
                {r === 7 && (
                  <Text style={[styles.label, { color: labelColor, bottom: 1, right: 3, fontSize: sq * 0.2 }]}>
                    {file}
                  </Text>
                )}
                {piece && (
                  <View style={styles.center} pointerEvents="none">
                    <Piece type={piece.type} color={piece.color} size={sq * 0.92} />
                  </View>
                )}
                {target && (
                  <View style={styles.center} pointerEvents="none">
                    <View
                      style={
                        piece || target.isEnPassant()
                          ? {
                              width: sq * 0.9,
                              height: sq * 0.9,
                              borderRadius: sq,
                              borderWidth: sq * 0.09,
                              borderColor: theme.board.hint,
                            }
                          : {
                              width: sq * 0.3,
                              height: sq * 0.3,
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
    </View>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: 4, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  label: { position: 'absolute', fontWeight: '700' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
