import type { ReactNode } from 'react';
import { Text, type TextProps } from 'react-native';
import { theme, type } from '../lib/theme';

type Props = TextProps & { variant?: keyof typeof type; color?: string; center?: boolean; children?: ReactNode };

/** Text in one of the design system's styles. */
export function Txt({ variant = 'body', color = theme.text, center, style, ...rest }: Props) {
  return <Text {...rest} style={[type[variant], { color }, center && { textAlign: 'center' }, style]} />;
}
