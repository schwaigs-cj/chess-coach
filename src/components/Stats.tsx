import { StyleSheet, View } from 'react-native';
import { space, theme } from '../lib/theme';
import { Txt } from './Txt';

type Stat = { value: string | number; label: string; testID?: string };

/** Up to three numbers side by side, each with what it counts underneath. */
export function Stats({ stats }: { stats: Stat[] }) {
  return (
    <View style={styles.row}>
      {stats.map((s) => (
        <View key={s.label} style={styles.stat}>
          <Txt variant="headline" testID={s.testID}>
            {s.value}
          </Txt>
          <Txt variant="small" color={theme.textDim}>
            {s.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1 },
});
