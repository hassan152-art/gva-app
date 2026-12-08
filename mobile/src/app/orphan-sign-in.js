/**
 * Orphan / guardian sign in: the orphan code (e.g. OR740) and the 6-digit PIN
 * the team sent on WhatsApp. After sign in they see the money that reached them.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, radii, space } from '../theme/tokens';
import { useAuth } from '../hooks/useAuth';
import { AuthShell, AuthFooterLink } from '../components/auth/AuthShell';
import { Button, Field } from '../components/ui';
import { Text } from '../components/Text';
import { useToast } from '../hooks/useToast';

export default function OrphanSignInScreen() {
  const router = useRouter();
  const { signInOrphan } = useAuth();
  const { showToast } = useToast();
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    try {
      await signInOrphan(code.trim(), pin.trim());
      // AuthGate sends orphans to their own page.
    } catch (err) {
      showToast({ message: err.message || 'Unable to sign in', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell
      showBack
      title="Orphan / guardian"
      subtitle="See every month your money was handed over to you."
      footer={<AuthFooterLink prompt="Are you a donor?" actionLabel="Sign in with email" onPress={() => router.replace('/sign-in')} />}
    >
      <Field
        label="Orphan code"
        value={code}
        onChangeText={(t) => setCode(t.toUpperCase())}
        placeholder="e.g. OR740"
        autoCapitalize="characters"
        filled
        style={{ marginBottom: space.base }}
      />
      <Field
        label="PIN"
        value={pin}
        onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 6))}
        placeholder="6-digit PIN"
        keyboardType="number-pad"
        secureTextEntry
        filled
        style={{ marginBottom: space.md }}
      />
      <View style={{ backgroundColor: colors.tint, borderRadius: 12, padding: 12, marginBottom: space.lg }}>
        <Text variant="caption" color={colors.ink2}>
          Don&apos;t have a PIN? Ask the Gaza Virtual Adoption team on WhatsApp — they will send your code and PIN.
        </Text>
      </View>
      <Button
        label="Sign in"
        onPress={submit}
        loading={busy}
        disabled={!code.trim() || pin.length < 6}
        height={56}
        radius={radii.chip}
      />
    </AuthShell>
  );
}
