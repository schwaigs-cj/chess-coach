import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { size, space, theme } from '../lib/theme';
import { Txt } from './Txt';

/** A scrolling page: one centred column with the app's margins. Every screen without a board to play on uses it. */
export function Screen({ children, gap = 'md' }: { children: ReactNode; gap?: keyof typeof space }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + space.xxl }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.column, { gap: space[gap] }]}>{children}</View>
    </ScrollView>
  );
}

/** A page with a board: everything centred under it. The board sizes itself; text goes in a `Column`. */
export function BoardScreen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <ScrollView contentContainerStyle={[styles.board, { paddingBottom: insets.bottom + space.xxl }]}>{children}</ScrollView>;
}

/** Text and buttons above or below a board. */
export function Column({ children }: { children: ReactNode }) {
  return <View style={styles.words}>{children}</View>;
}

/** Starts a new part of a page. `aside` goes on the right, such as a link. */
export function Section({ title, note, aside }: { title: string; note?: string; aside?: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Txt variant="title" accessibilityRole="header" style={styles.fill}>
          {title}
        </Txt>
        {aside}
      </View>
      {note && <Txt color={theme.textDim}>{note}</Txt>}
    </View>
  );
}

/** A page with nothing on it yet: what will be here, and the way to get it. */
export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Screen gap="lg">
      <View style={styles.empty}>
        <Txt variant="headline" accessibilityRole="header">
          {title}
        </Txt>
        <Txt color={theme.textDim}>{text}</Txt>
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center', paddingHorizontal: space.lg, paddingTop: space.sm },
  column: { width: '100%', maxWidth: size.column },
  board: { flexGrow: 1, alignItems: 'center', paddingHorizontal: space.md, paddingTop: space.sm, gap: space.md },
  words: { width: '100%', maxWidth: size.column, gap: space.md },
  section: { marginTop: space.lg, gap: space.xs },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: space.md },
  fill: { flex: 1 },
  empty: { gap: space.sm, paddingTop: space.xl },
});
