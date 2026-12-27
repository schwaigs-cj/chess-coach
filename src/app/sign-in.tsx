import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { Mark } from '../components/Logo';
import { Empty, Screen } from '../components/Screen';
import { TextLink } from '../components/TextLink';
import { Txt } from '../components/Txt';
import { authProviderEnabled, supabase } from '../lib/supabase';
import { radius, size, space, theme } from '../lib/theme';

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
      <Empty title="No accounts yet" text="Accounts aren’t set up in this build. Everything you do is saved on this device.">
        <Button title="Carry on as a guest" onPress={() => router.back()} />
      </Empty>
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
    <Screen gap="lg">
      <View style={styles.top}>
        <Mark size={size.clock} />
        <Txt variant="headline" center accessibilityRole="header">
          {codeSent ? 'Check your email' : 'Keep your progress'}
        </Txt>
        <Txt color={theme.textDim} center>
          {codeSent ? `We sent a code to ${email.trim()}.` : 'Sign in and your games and training follow you to any device.'}
        </Txt>
      </View>
      {!codeSent && googleAvailable && <Button title="Continue with Google" onPress={signInWithGoogle} disabled={busy} />}
      {!codeSent && appleAvailable && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={radius.md}
          style={styles.apple}
          onPress={signInWithApple}
        />
      )}
      {!codeSent && (googleAvailable || appleAvailable) && (
        <Txt color={theme.textDim} center>
          or use your email
        </Txt>
      )}
      {codeSent ? (
        <Field
          label="Code"
          value={code}
          onChangeText={setCode}
          placeholder="Code from the email"
          keyboardType="number-pad"
          autoComplete="one-time-code"
        />
      ) : (
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
      )}
      <Button
        title={codeSent ? 'Sign in' : 'Email me a code'}
        variant={codeSent || !(googleAvailable || appleAvailable) ? 'primary' : 'secondary'}
        onPress={codeSent ? verifyCode : sendCode}
        disabled={busy || (codeSent ? code.trim() === '' : !email.includes('@'))}
      />
      {codeSent && (
        <View style={styles.center}>
          <TextLink
            title="Use a different email"
            onPress={() => {
              setCodeSent(false);
              setCode('');
              setError(null);
            }}
          />
        </View>
      )}
      {error && (
        <Txt color={theme.danger} center>
          {error}
        </Txt>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  apple: { height: size.button, width: '100%' },
  center: { alignItems: 'center' },
});
