/** A letter, result or photo the child sent (approved by the team), shown to the child's sponsor. */
import { useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { Text } from '../Text';
import { Icon } from '../Icon';
import { Box, font } from './Kit';
import { colors } from '../../theme/tokens';
import { fmtDate, viewUrl } from '../../lib/donorApp';
import { toDriveThumbnailUrl } from '../../lib/driveMedia';
import { mediaUri } from '../../lib/orphanMedia';

export function ChildUpdate({ update }) {
  const [broken, setBroken] = useState(false);
  return (
    <Box style={{ marginBottom: 10, padding: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {update.url ? (
          <Pressable onPress={() => Linking.openURL(viewUrl(update.url))} accessibilityRole="button" accessibilityLabel={`Open ${update.title}`}>
            {broken ? (
              <View style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="image" size={24} color={colors.green} />
              </View>
            ) : (
              <Image
                source={{ uri: mediaUri(toDriveThumbnailUrl(update.url, 240)) }}
                style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: colors.hairline }}
                onError={() => setBroken(true)}
              />
            )}
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          <Text variant="label" style={font.bold}>
            {update.title}
          </Text>
          {update.text ? (
            <Text variant="caption" color={colors.ink} style={{ marginTop: 4 }}>
              “{update.text}”
            </Text>
          ) : null}
          {update.date ? (
            <Text variant="tiny" color={colors.muted} style={{ marginTop: 4 }}>
              {fmtDate(update.date)}
            </Text>
          ) : null}
        </View>
      </View>
    </Box>
  );
}
