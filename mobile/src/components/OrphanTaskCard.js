/**
 * One task the team gave the child (letter for the sponsor, school result, photo …).
 * Open / sent back → the child writes an answer and can attach a photo or PDF.
 */
import { useState } from 'react';
import { Image, Linking, Pressable, TextInput, View } from 'react-native';
import { api } from '../api/client';
import { Text } from './Text';
import { Icon } from './Icon';
import { Button } from './ui';
import { Box, font } from './donor/Kit';
import { colors } from '../theme/tokens';
import { appendFile, fmtDate, pickFile, viewUrl } from '../lib/donorApp';
import { toDriveThumbnailUrl } from '../lib/driveMedia';
import { mediaUri } from '../lib/orphanMedia';

const STATE = {
  open: { label: 'To do', bg: '#FFF7ED', fg: '#C2410C', icon: 'clock' },
  returned: { label: 'Please answer again', bg: '#FEF2F2', fg: '#B91C1C', icon: 'clock' },
  submitted: { label: 'Sent · team is checking', bg: '#EEF4FF', fg: '#1D4ED8', icon: 'check' },
  approved: { label: 'Done', bg: '#EAF7EF', fg: '#0C7A44', icon: 'check' },
};

export function OrphanTaskCard({ task, onSaved }) {
  const s = STATE[task.status] || STATE.open;
  const canAnswer = task.status === 'open' || task.status === 'returned';
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [thumbBroken, setThumbBroken] = useState(false);

  async function send() {
    setError(null);
    if (!text.trim() && !file) {
      setError('Write an answer or attach a photo.');
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append('text', text.trim());
      await appendFile(form, 'attachment', file);
      await api.answerTask(task.id, form);
      setText('');
      setFile(null);
      onSaved?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box style={{ marginBottom: 10, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: s.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={s.icon} size={18} color={s.fg} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="label" style={font.bold}>
            {task.title}
          </Text>
          {task.dueDate ? (
            <Text variant="tiny" color={colors.muted} style={{ marginTop: 2 }}>
              Please send by {fmtDate(task.dueDate)}
            </Text>
          ) : null}
          <View style={{ flexDirection: 'row', marginTop: 6 }}>
            <View style={{ backgroundColor: s.bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text variant="tiny" color={s.fg} style={font.bold}>
                {s.label}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {task.details ? (
        <Text variant="caption" color={colors.ink} style={{ marginTop: 10 }}>
          {task.details}
        </Text>
      ) : null}

      {task.status === 'returned' && task.adminNote ? (
        <View style={{ marginTop: 10, backgroundColor: '#FEF2F2', borderRadius: 12, padding: 10 }}>
          <Text variant="tiny" color="#B91C1C" style={font.bold}>
            Note from the team
          </Text>
          <Text variant="caption" color={colors.ink}>
            {task.adminNote}
          </Text>
        </View>
      ) : null}

      {!canAnswer && (task.answerText || task.answerUrl) ? (
        <View style={{ marginTop: 10, flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: colors.canvas || '#F5F7F8', borderRadius: 12, padding: 10 }}>
          {task.answerUrl ? (
            <Pressable onPress={() => Linking.openURL(viewUrl(task.answerUrl))} accessibilityRole="button" accessibilityLabel="Open what you sent">
              {thumbBroken ? (
                <View style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: colors.hairline, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="image" size={20} color={colors.muted2} />
                </View>
              ) : (
                <Image
                  source={{ uri: mediaUri(toDriveThumbnailUrl(task.answerUrl, 200)) }}
                  style={{ width: 48, height: 48, borderRadius: 10, backgroundColor: colors.hairline }}
                  onError={() => setThumbBroken(true)}
                />
              )}
            </Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <Text variant="tiny" color={colors.muted}>
              You sent{task.submittedAt ? ` on ${fmtDate(task.submittedAt)}` : ''}
            </Text>
            {task.answerText ? (
              <Text variant="caption" color={colors.ink} numberOfLines={3}>
                {task.answerText}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {canAnswer ? (
        <View style={{ marginTop: 12 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Write your answer"
            placeholderTextColor={colors.placeholder}
            multiline
            accessibilityLabel="Your answer"
            style={{
              minHeight: 80,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: colors.fieldBorder,
              padding: 12,
              fontSize: 15,
              color: colors.ink,
              textAlignVertical: 'top',
              fontFamily: font.regular.fontFamily,
            }}
          />
          <Pressable
            onPress={async () => {
              const f = await pickFile().catch(() => null);
              if (f) setFile(f);
            }}
            accessibilityRole="button"
            style={{ marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.fieldBorder, borderRadius: 14, padding: 12 }}
          >
            <Icon name={file ? 'check' : 'image'} size={20} color={colors.green} />
            <Text variant="caption" style={{ flex: 1, color: colors.ink }} numberOfLines={1}>
              {file ? file.name || 'Photo attached' : 'Attach a photo or PDF'}
            </Text>
            {file ? (
              <Text variant="tiny" color={colors.muted} onPress={() => setFile(null)}>
                Remove
              </Text>
            ) : null}
          </Pressable>
          {error ? (
            <Text variant="tiny" color={colors.heart} style={{ marginTop: 8 }}>
              {error}
            </Text>
          ) : null}
          <Button label="Send to the team" icon="arrow" onPress={send} loading={busy} height={46} style={{ marginTop: 10 }} />
        </View>
      ) : null}
    </Box>
  );
}
