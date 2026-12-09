/** Card that opens the helper chatbot (Help tab, guest Help tab, child's Complaints tab). */
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '../Text';
import { Icon } from '../Icon';
import { font, shadow } from './Kit';
import { colors } from '../../theme/tokens';

export function ChatCard({ style }) {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push('/help-chat')}
      accessibilityRole="button"
      accessibilityLabel="Chat with us"
      style={({ pressed }) => [{ marginTop: 16, borderRadius: 20, opacity: pressed ? 0.9 : 1 }, shadow.card, style]}
    >
      <LinearGradient
        colors={['#0F8A4C', '#0B5E35']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 }}
      >
        <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="help" size={24} color={colors.white} strokeWidth={2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" color={colors.white} style={font.bold}>
            Chat with us
          </Text>
          <Text variant="tiny" color="rgba(255,255,255,0.88)" style={{ marginTop: 2, lineHeight: 16 }}>
            Ask any question — get an answer right away, in English or Roman Urdu
          </Text>
        </View>
        <Icon name="chevron" size={18} color={colors.white} />
      </LinearGradient>
    </Pressable>
  );
}
