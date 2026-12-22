import type { ReactNode } from 'react';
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

/** A titled group of rows in one card. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title && (
        <Txt variant="label" color={theme.textDim} accessibilityRole="header">
          {title}
        </Txt>
      )}
      <View style={styles.list}>{children}</View>
    </View>
  );
}

type RowProps = { title: string; detail?: string; icon: IconName; onPress: () => void; testID?: string };

export function ListRow({ title, detail, icon, onPress, testID }: RowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.surface }]}
    >
      <Icon name={icon} color={theme.accent} />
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
  list: { backgroundColor: theme.panel, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: size.button },
  rowText: { flex: 1 },
});
