import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { authProviderEnabled, supabase } from '../lib/supabase';
import { theme } from '../lib/theme';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    // Shown only once the device supports it and the Supabase project has Apple switched on.
    Promise.all([AppleAuthentication.isAvailableAsync(), authProviderEnabled('apple')]).then(([device, project]) =>
      setAppleAvailable(device && project),
    );
  }, []);

  if (!supabase) {
    return (
      <View style={styles.screen}>
        <Text style={styles.body}>Accounts aren’t set up yet.</Text>
      </View>
    );
  }
  const client = supabase;

  async function run(action: () => Promise<{ error: { message: string } | null }>, onSuccess: () => void) {
    setBusy(true);
    setError(null);
    try {
      const { error } = await action();
      if (error) setError(error.message);
      else onSuccess();
    } catch (e) {
      // Closing the Apple sheet isn't an error.
      if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return;
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const done = () => router.back();

  const sendCode = () =>
    run(() => client.auth.signInWithOtp({ email: email.trim() }), () => setCodeSent(true));

  const verifyCode = () =>
    run(() => client.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' }), done);

  const signInWithApple = () =>
    run(async () => {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      if (!credential.identityToken) return { error: { message: 'Apple did not return a sign-in token.' } };
      return client.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    }, done);

  // Web only for now: the browser leaves for Google and comes back to the app's
  // home page, where the Supabase client finishes the sign-in. The iPhone needs
  // native Google Sign-In, which comes with the iOS build.
  const googleAvailable = Platform.OS === 'web';
  const signInWithGoogle = () =>
    run(
      () =>
        client.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}/` },
        }),
      () => {},
    );

  return (
    <View style={styles.screen}>
      <View style={styles.column}>
        {googleAvailable && (
          <>
            <Button title="Continue with Google" onPress={signInWithGoogle} disabled={busy} />
            <Text style={styles.divider}>or</Text>
          </>
        )}
        {appleAvailable && (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={10}
            style={styles.apple}
            onPress={signInWithApple}
          />
        )}
        <Text style={styles.body}>
          {codeSent ? `Enter the code we emailed to ${email.trim()}.` : 'Sign in with a one-time code sent to your email.'}
        </Text>
        {codeSent ? (
          <TextInput
            style={styles.input}
            value={code}
            onChangeText={setCode}
            placeholder="Code"
            placeholderTextColor={theme.textDim}
            keyboardType="number-pad"
            autoComplete="one-time-code"
          />
        ) : (
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={theme.textDim}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
        )}
        <Button
          title={codeSent ? 'Verify code' : 'Email me a code'}
          onPress={codeSent ? verifyCode : sendCode}
          disabled={busy || (codeSent ? code.trim() === '' : !email.includes('@'))}
        />
        {error && <Text style={styles.error}>{error}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', padding: 24 },
  column: { width: '100%', maxWidth: 440, gap: 16, marginTop: 16 },
  apple: { height: 50, width: '100%' },
  body: { color: theme.textDim, fontSize: 16, lineHeight: 22 },
  input: {
    backgroundColor: theme.panel,
    color: theme.text,
    borderRadius: 10,
    padding: 14,
    fontSize: 17,
  },
  error: { color: theme.danger, fontSize: 15 },
  divider: { color: theme.textDim, fontSize: 14, textAlign: 'center' },
});
