import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { theme } from '../lib/theme';

// Draft policy matching what the app does today. Have it reviewed before the
// app is offered to the public; docs/privacy-policy.md is the same text.
const SECTIONS: [string, string][] = [
  [
    'What stays on your device',
    'Games you import, their analysis, your placement games, training progress and settings are stored on your device. Game analysis runs on your device too. In guest mode nothing else is kept anywhere.',
  ],
  [
    'What we store if you sign in',
    'Your email address (or the identifier from Sign in with Apple or Google), a display name, your estimated rating, the usernames of the accounts you link, and your games, so they follow you across devices. This is held by our database provider, Supabase.',
  ],
  [
    'Signing in with Google',
    'If you choose Continue with Google, we receive your name, email address and profile picture from Google, and use them only to create and identify your account. We do not access any other Google data.',
  ],
  [
    'Chess.com and Lichess',
    'When you link an account, the app asks those sites for the public games and ratings of the username you typed. It never asks for or sees your password there. Puzzles are fetched from Lichess.',
  ],
  [
    'The AI coach',
    'If you ask the AI coach for a note, the statistics or the position it is commenting on are sent to Anthropic to write the reply. Your email and name are not included. The coach’s deep analysis of your play is saved with your account so it does not have to be written again each time.',
  ],
  [
    'What we do not do',
    'No advertising, no selling of data, no tracking across other apps or sites.',
  ],
  [
    'Deleting your data',
    'Settings has a button that deletes everything on the device, and one that deletes your account together with everything stored with it.',
  ],
];

export default function Privacy() {
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.column}>
        {SECTIONS.map(([title, body]) => (
          <View key={title} style={styles.section}>
            <Text style={styles.heading}>{title}</Text>
            <Text style={styles.body}>{body}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { alignItems: 'center', padding: 16 },
  column: { width: '100%', maxWidth: 560, gap: 16 },
  section: { gap: 4 },
  heading: { color: theme.text, fontSize: 17, fontWeight: '800' },
  body: { color: theme.text, fontSize: 15, lineHeight: 22 },
});
