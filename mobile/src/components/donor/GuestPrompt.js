/**
 * What a guest sees on a donor tab (Donations, Help, Profile): the tab stays open with the tab bar,
 * and a short card offers Google, email sign-in or a new account. After signing in they come back here.
 */
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '../Text';
import { Icon } from '../Icon';
import { Button } from '../ui';
import { SocialAuthRow } from '../auth/SocialAuth';
import { useGoogleSignIn } from '../auth/useGoogleSignIn';
import { Box, Page, font } from './Kit';
import { colors } from '../../theme/tokens';
import { setAfterLogin } from '../../lib/donorApp';

export function GuestPrompt({ tab, title, subtitle, icon, heading, text, returnTo, children }) {
  const router = useRouter();
  const google = useGoogleSignIn();
  const go = (to) => {
    setAfterLogin(returnTo);
    router.push(to);
  };
  return (
    <Page band title={title} subtitle={subtitle} tab={tab}>
      {children}
      <Box style={{ marginTop: 18, padding: 20, alignItems: 'stretch' }}>
        <View style={{ alignItems: 'center' }}>
          <LinearGradient colors={['#EAF7EF', '#D7F0E1']} style={{ width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={icon} size={28} color={colors.green} />
          </LinearGradient>
          <Text variant="bodyStrong" style={[font.bold, { marginTop: 12, textAlign: 'center' }]}>
            {heading}
          </Text>
          <Text variant="caption" color={colors.muted} style={{ marginTop: 6, textAlign: 'center', lineHeight: 20 }}>
            {text}
          </Text>
        </View>
        <View style={{ marginTop: 18 }}>
          <SocialAuthRow
            label="Continue with Google"
            kind="google"
            busy={google.busy}
            onPress={() => {
              setAfterLogin(returnTo);
              google.onPress();
            }}
          />
          <Button label="Sign in with email" icon="lock" onPress={() => go('/sign-in')} height={50} />
          <Button label="Create an account" kind="secondary" onPress={() => go('/sign-up')} height={50} style={{ marginTop: 10 }} />
        </View>
      </Box>
    </Page>
  );
}
