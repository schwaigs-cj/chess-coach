import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { useEffect, useState } from 'react';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { EngineHost } from '../components/EngineHost';
import { LaunchScreen } from '../components/LaunchScreen';
import { HomeButton } from '../components/Logo';
import { AuthProvider } from '../lib/auth';
import { loadBoardColor } from '../lib/boardColor';
import { useAutoSync } from '../lib/import/autoSync';
import { theme, type } from '../lib/theme';

export default function RootLayout() {
  // The native splash stays up until the first render, so nothing shows in the wrong font.
  // If the font can't load, the app opens in the system font.
  const [loaded, failed] = useFonts({ Gabarito_700Bold, Gabarito_800ExtraBold });
  // Read before anything shows, so no board changes colour in front of you.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadBoardColor().finally(() => setReady(true));
  }, []);
  useAutoSync();
  if ((!loaded && !failed) || !ready) return null;

  return (
    <AuthProvider>
      <EngineHost />
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: theme.bg },
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: type.heading.fontFamily, fontSize: type.heading.fontSize },
          headerTintColor: theme.text,
          headerUserInterfaceStyle: 'dark',
          headerBackButtonDisplayMode: 'minimal',
          headerRight: () => <HomeButton />,
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Blunder Buster', headerShown: false }} />
        <Stack.Screen name="welcome" options={{ title: 'Welcome', headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="menu" options={{ title: 'Menu', headerShown: false }} />
        <Stack.Screen name="placement" options={{ title: 'Find your level' }} />
        <Stack.Screen name="play" options={{ title: 'Play the bot' }} />
        <Stack.Screen name="accounts" options={{ title: 'Linked accounts' }} />
        <Stack.Screen name="games" options={{ title: 'Your games' }} />
        <Stack.Screen name="game/[id]" options={{ title: 'Game review', headerShown: false }} />
        <Stack.Screen name="game/full/[id]" options={{ title: 'Full game' }} />
        <Stack.Screen name="insights" options={{ title: 'Insights' }} />
        <Stack.Screen name="plan" options={{ title: 'Study plan' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
        <Stack.Screen name="train/lessons" options={{ title: 'Lessons' }} />
        <Stack.Screen name="train/lesson" options={{ title: 'Lesson' }} />
        <Stack.Screen name="train/mistakes" options={{ title: 'Mixed review' }} />
        <Stack.Screen name="train/puzzles" options={{ title: 'Puzzles' }} />
        <Stack.Screen name="train/openings" options={{ title: 'Openings' }} />
        <Stack.Screen name="train/opening/[id]" options={{ title: 'Opening' }} />
        <Stack.Screen name="train/endgames" options={{ title: 'Endgames' }} />
        <Stack.Screen name="train/endgame/[id]" options={{ title: 'Endgame' }} />
        <Stack.Screen name="train/technique/[id]" options={{ title: 'Show me' }} />
        <Stack.Screen name="sign-in" options={{ title: 'Sign in', presentation: 'modal', headerRight: undefined }} />
      </Stack>
      <LaunchScreen />
    </AuthProvider>
  );
}
