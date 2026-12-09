/**
 * Gaza Team home: for one month, the sponsored children who still need their
 * money handed over. Tap a child → take a photo of the hand-over (or pick one)
 * → save. The orphan sees "Received" with that photo in their own app.
 */
import { useCallback, useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
// eslint-disable-next-line import/namespace -- the lint parser can't read this package's TypeScript source; Metro bundles it fine
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Text } from '../components/Text';
import { Icon } from '../components/Icon';
import { Button } from '../components/ui';
import { Box, ChildPhoto, ChoiceChip, Empty, ErrorNote, Loading, Page, Tabs, font } from '../components/donor/Kit';
import { colors } from '../theme/tokens';
import { MONTHS, appendFile, pickFile, useCachedState } from '../lib/donorApp';

const CURRENCIES = ['USD', 'ILS', 'PKR', 'EUR'];

function lastMonths(n = 4) {
  const out = [];
  const d = new Date();
  for (let i = 0; i < n; i += 1) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push({ year: x.getFullYear(), month: x.getMonth() + 1 });
  }
  return out;
}

const SPONSOR = {
  paid: ['Sponsor paid', '#EEF4FF', '#1D4ED8'],
  partial: ['Sponsor paid part · wait', '#FFF7ED', '#C2410C'],
  unpaid: ['Sponsor not paid yet', '#F1F4F6', '#4B5563'],
};

function Input(props) {
  return (
    <TextInput
      placeholderTextColor={colors.muted2}
      {...props}
      style={[{ backgroundColor: colors.canvas, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.ink }, props.style]}
    />
  );
}

function ProofSheet({ child, year, month, onClose, onSaved }) {
  const { showToast } = useToast();
  const [file, setFile] = useState(null);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [receivedOn, setReceivedOn] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function takePhoto() {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showToast({ message: 'Allow the camera to take the proof photo', tone: 'error' });
        return;
      }
      const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (res.canceled) return;
      const a = res.assets[0];
      setFile({ uri: a.uri, name: a.fileName || `proof-${Date.now()}.jpg`, mimeType: a.mimeType || 'image/jpeg', size: a.fileSize, file: a.file });
    } catch (e) {
      showToast({ message: e.message || 'Camera not available', tone: 'error' });
    }
  }

  async function choose() {
    const f = await pickFile();
    if (f) setFile(f);
  }

  async function save() {
    if (!file) {
      showToast({ message: 'Add a photo of the money being handed over', tone: 'error' });
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append('orphanId', child.id);
      form.append('year', String(year));
      form.append('month', String(month));
      if (amount.trim()) form.append('amount', amount.trim());
      form.append('currency', currency);
      if (receivedOn.trim()) form.append('receivedOn', receivedOn.trim());
      if (note.trim()) form.append('note', note.trim());
      await appendFile(form, 'proof', file);
      const r = await api.gazaUploadProof(form);
      onSaved(r.message || 'Proof saved');
    } catch (e) {
      showToast({ message: e.message || 'Upload failed', tone: 'error' });
      setBusy(false);
    }
  }

  const isImage = file && (/^image\//.test(file.mimeType || '') || /\.(jpe?g|png|webp)$/i.test(file.name || ''));

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}>
        <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '92%' }}>
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 34 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <ChildPhoto uri={child.photoUrl} name={child.name} size={48} radius={14} />
              <View style={{ flex: 1 }}>
                <Text variant="label" style={font.bold} numberOfLines={1}>
                  {child.name}
                </Text>
                <Text variant="tiny" color={colors.muted}>
                  {child.code} · {MONTHS[month - 1]} {year}
                </Text>
              </View>
              <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
                <Icon name="x" size={22} color={colors.muted} />
              </Pressable>
            </View>

            {file ? (
              <View style={{ alignItems: 'center', marginBottom: 12 }}>
                {isImage ? (
                  <Image source={{ uri: file.uri }} style={{ width: '100%', height: 200, borderRadius: 16, backgroundColor: colors.canvas }} resizeMode="cover" />
                ) : (
                  <View style={{ width: '100%', padding: 20, borderRadius: 16, backgroundColor: colors.canvas, alignItems: 'center' }}>
                    <Icon name="receipt" size={28} color={colors.green} />
                    <Text variant="caption" style={{ marginTop: 6 }}>
                      {file.name}
                    </Text>
                  </View>
                )}
                <Pressable onPress={() => setFile(null)} style={{ marginTop: 8 }}>
                  <Text variant="caption" color={colors.green} style={font.bold}>
                    Change photo
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
                <Pressable
                  onPress={takePhoto}
                  accessibilityRole="button"
                  style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 22, borderRadius: 16, backgroundColor: colors.green }}
                >
                  <Icon name="image" size={24} color={colors.white} strokeWidth={2} />
                  <Text variant="label" color={colors.white} style={font.bold}>
                    Take photo
                  </Text>
                </Pressable>
                <Pressable
                  onPress={choose}
                  accessibilityRole="button"
                  style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 22, borderRadius: 16, borderWidth: 1, borderColor: colors.hairline }}
                >
                  <Icon name="upload" size={24} color={colors.green} strokeWidth={2} />
                  <Text variant="label" style={font.bold}>
                    From phone
                  </Text>
                </Pressable>
              </View>
            )}

            <Text variant="tiny" color={colors.muted} style={[font.bold, { marginBottom: 6 }]}>
              AMOUNT HANDED OVER
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
              <Input value={amount} onChangeText={setAmount} placeholder="e.g. 100" keyboardType="decimal-pad" style={{ flex: 1 }} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {CURRENCIES.map((c) => (
                <ChoiceChip key={c} label={c} on={currency === c} onPress={() => setCurrency(c)} />
              ))}
            </View>
            <Text variant="tiny" color={colors.muted} style={[font.bold, { marginBottom: 6 }]}>
              DATE RECEIVED (YYYY-MM-DD)
            </Text>
            <Input value={receivedOn} onChangeText={setReceivedOn} placeholder="2026-12-08" style={{ marginBottom: 12 }} />
            <Text variant="tiny" color={colors.muted} style={[font.bold, { marginBottom: 6 }]}>
              NOTE
            </Text>
            <Input value={note} onChangeText={setNote} placeholder="e.g. given to the mother at home" multiline style={{ minHeight: 64, marginBottom: 18, textAlignVertical: 'top' }} />
            <Button label="Save proof" onPress={save} loading={busy} disabled={!file} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function GazaScreen() {
  const { user, signOut } = useAuth();
  const { showToast } = useToast();
  const months = lastMonths(4);
  const [period, setPeriod] = useState(months[0]);
  const [only, setOnly] = useState('todo');
  const [q, setQ] = useState('');
  const [data, setData] = useCachedState(`gaza:${user?.id}:${period.year}-${period.month}:${only}`);
  const [error, setError] = useState(null);
  const [uploadFor, setUploadFor] = useState(null);

  const load = useCallback(() => {
    setError(null);
    return api
      .gazaChildren({ year: period.year, month: period.month, q: q.trim(), only })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [period, q, only, setData]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // search as you type, a little delayed
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const c = data?.counts;
  const left = c ? Math.max(0, c.total - c.handedOver) : null;

  return (
    <Page
      band
      withTabBar={false}
      title="Gaza Team"
      subtitle={`Hand-over proof · ${user?.fullName || ''}`.replace(/ · $/, '')}
      right={
        <Pressable
          onPress={signOut}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.18)' }}
        >
          <Text variant="tiny" color={colors.white} style={font.bold}>
            Sign out
          </Text>
        </Pressable>
      }
      bandExtra={
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {months.map((m) => {
              const on = m.year === period.year && m.month === period.month;
              return (
                <Pressable
                  key={`${m.year}-${m.month}`}
                  onPress={() => setPeriod(m)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: on ? colors.white : 'rgba(255,255,255,0.16)' }}
                >
                  <Text variant="caption" color={on ? colors.greenDeep : colors.white} style={font.bold}>
                    {MONTHS[m.month - 1]} {m.year}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            {[
              ['Still to do', left],
              ['Handed over', c?.handedOver],
              ['Sponsor paid', c?.sponsorPaid],
            ].map(([label, v], i) => (
              <View key={label} style={{ flex: 1, borderRadius: 16, padding: 10, backgroundColor: i === 0 ? colors.white : 'rgba(255,255,255,0.16)' }}>
                <Text variant="h2" color={i === 0 ? colors.greenDeep : colors.white} style={font.bold}>
                  {v ?? '–'}
                </Text>
                <Text variant="tiny" color={i === 0 ? colors.greenText : 'rgba(255,255,255,0.85)'}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      }
    >
      <Tabs
        items={[
          { key: 'todo', label: 'Still to do' },
          { key: 'done', label: 'Handed over' },
          { key: '', label: 'All' },
        ]}
        value={only}
        onChange={setOnly}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.canvas, borderRadius: 14, paddingHorizontal: 12, marginTop: 12, marginBottom: 12 }}>
        <Icon name="search" size={18} color={colors.muted2} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Code, name, guardian…"
          placeholderTextColor={colors.muted2}
          style={{ flex: 1, paddingVertical: 12, fontSize: 15, color: colors.ink }}
        />
      </View>
      <ErrorNote message={error} />

      {!data && !error ? (
        <Loading count={5} />
      ) : data && data.children.length === 0 ? (
        <Empty
          icon="check"
          title={only === 'todo' ? 'All done for this month' : 'No children found'}
          text={only === 'todo' ? 'Every sponsored child has a hand-over photo.' : 'Try another month or search.'}
        />
      ) : (
        (data?.children || []).map((ch) => {
          const s = SPONSOR[ch.sponsorPaid] || SPONSOR.unpaid;
          return (
            <Box key={ch.id} style={{ marginBottom: 10, padding: 12 }} onPress={ch.handedOver ? undefined : () => setUploadFor(ch)} accessibilityLabel={`Upload proof for ${ch.name}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ChildPhoto uri={ch.photoUrl} name={ch.name} size={52} radius={14} />
                <View style={{ flex: 1 }}>
                  <Text variant="label" style={font.bold} numberOfLines={1}>
                    {ch.name}
                  </Text>
                  <Text variant="tiny" color={colors.muted} numberOfLines={1}>
                    {[ch.code, ch.guardian && `Guardian: ${ch.guardian}`, ch.location].filter(Boolean).join(' · ')}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                    <View style={{ backgroundColor: s[1], borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                      <Text variant="tiny" color={s[2]} style={font.bold}>
                        {s[0]}
                      </Text>
                    </View>
                    {ch.late ? (
                      <View style={{ backgroundColor: '#FEE2E2', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                        <Text variant="tiny" color="#B91C1C" style={font.bold}>
                          Late · {ch.daysWaiting} days
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                {ch.handedOver ? (
                  <View style={{ alignItems: 'center' }}>
                    <Icon name="check" size={22} color="#0C7A44" strokeWidth={2.4} />
                    <Text variant="tiny" color="#0C7A44" style={font.bold}>
                      Done
                    </Text>
                  </View>
                ) : (
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="upload" size={18} color={colors.white} strokeWidth={2.2} />
                  </View>
                )}
              </View>
            </Box>
          );
        })
      )}

      {uploadFor ? (
        <ProofSheet
          child={uploadFor}
          year={period.year}
          month={period.month}
          onClose={() => setUploadFor(null)}
          onSaved={(msg) => {
            setUploadFor(null);
            showToast({ message: msg, tone: 'success' });
            load();
          }}
        />
      ) : null}
    </Page>
  );
}
