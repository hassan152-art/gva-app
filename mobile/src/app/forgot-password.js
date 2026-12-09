/**
 * Forgot password: the donor writes their email (and WhatsApp). The team gets it as a
 * "Forgot password" complaint in the portal, sets a new password and sends it on WhatsApp.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../api/client';
import { colors, radii, space } from '../theme/tokens';
import { Icon } from '../components/Icon';
import { Text } from '../components/Text';
import { AuthShell } from '../components/auth/AuthShell';
import { Button, Field } from '../components/ui';
import { useToast } from '../hooks/useToast';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  async function submit() {
    setBusy(true);
    try {
      const r = await api.forgotPassword(email.trim(), whatsapp.trim());
      setDone(r.message);
    } catch (e) {
      showToast({ message: e.message || 'Could not send. Please try again.', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <AuthShell showBack title="Request sent" subtitle={done}>
        <View style={{ alignItems: 'center', marginBottom: space.xl }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={34} color={colors.green} strokeWidth={2.4} />
          </View>
        </View>
        <Button label="Back to sign in" onPress={() => router.replace('/sign-in')} height={56} radius={radii.chip} />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      showBack
      title="Forgot password?"
      subtitle="Write your email and WhatsApp number. Our team will set a new password and send it to you on WhatsApp."
    >
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoComplete="email"
        filled
        style={{ marginBottom: space.base }}
      />
      <Field
        label="WhatsApp number"
        value={whatsapp}
        onChangeText={setWhatsapp}
        placeholder="+92 300 1234567"
        keyboardType="phone-pad"
        autoComplete="tel"
        filled
        style={{ marginBottom: space.lg }}
      />
      <Button label="Send request" onPress={submit} loading={busy} height={56} radius={radii.chip} disabled={!email.trim()} />
      <Text variant="tiny" color={colors.muted} style={{ marginTop: space.md, textAlign: 'center' }}>
        Signed up with Google? Just tap “Continue with Google” on the sign-in screen.
      </Text>
    </AuthShell>
  );
}
