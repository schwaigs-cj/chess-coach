import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';
import { radius, size, space, theme } from '../lib/theme';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

/** The one card: panel fill, no border, no shadow. */
export function Card({ children, style, ...rest }: ViewProps) {
  return (
    <View {...rest} style={[styles.card, style]}>
      {children}
    </View>
  );
}

/** A titled group of rows in one card, with a line between rows. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title && (
        <Txt variant="label" color={theme.textDim} accessibilityRole="header">
          {title}
        </Txt>
      )}
      <View style={styles.list}>
        {Children.toArray(children).map((row, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={styles.line} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = { title: string; detail?: string; icon: IconName; /** The icon sits on a badge of this colour. */ color?: string; onPress: () => void; testID?: string };

export function ListRow({ title, detail, icon, color = theme.accent, onPress, testID }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
    >
      <View style={styles.badge}>
        <View style={[StyleSheet.absoluteFill, styles.badgeFill, { backgroundColor: color }]} />
        <Icon name={icon} color={color} />
      </View>
      <View style={styles.rowText}>
        <Txt variant="heading">{title}</Txt>
        {detail && (
          <Txt variant="small" color={theme.textDim} numberOfLines={1}>
            {detail}
          </Txt>
        )}
      </View>
      <Icon name="chevron" color={theme.textMuted} size={size.badge} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.panel, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  group: { gap: space.sm },
  list: { backgroundColor: theme.sky.card, borderRadius: radius.lg, borderWidth: 1, borderColor: theme.sky.cardEdge, overflow: 'hidden' },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: theme.sky.track, marginLeft: space.lg + size.tap + space.md },
  badge: { width: size.tap, height: size.tap, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  badgeFill: { opacity: 0.2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: size.button },
  rowText: { flex: 1 },
});
