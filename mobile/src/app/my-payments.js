/**
 * Orphan / guardian home: every month, did the money reach the child?
 *  - Received    → the Gaza team uploaded a photo of the hand-over
 *  - On the way  → the sponsor has paid, the Gaza team has not handed it over yet
 *  - Not yet     → the sponsor has not paid that month yet
 * Plus their complaints (the same tickets the donors use).
 */
import { useCallback, useState } from 'react';
import { Image, Linking, Pressable, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { Text } from '../components/Text';
import { Icon } from '../components/Icon';
import { Box, ChildPhoto, Empty, ErrorNote, Loading, Page, SectionLabel, StatusPill, Tabs, font } from '../components/donor/Kit';
import { colors } from '../theme/tokens';
import { fmtDate, useCachedState, viewUrl } from '../lib/donorApp';
import { toDriveThumbnailUrl } from '../lib/driveMedia';
import { mediaUri } from '../lib/orphanMedia';
import { OrphanTaskCard } from '../components/OrphanTaskCard';
import { ChatCard } from '../components/donor/ChatCard';

const STATE = {
  received: { label: 'Received', bg: '#EAF7EF', fg: '#0C7A44', icon: 'check' },
  on_the_way: { label: 'On the way', bg: '#EEF4FF', fg: '#1D4ED8', icon: 'clock' },
  not_yet: { label: 'Not paid yet', bg: '#F1F4F6', fg: '#4B5563', icon: 'calendar' },
};

function money(d) {
  if (d.amount == null) return null;
  return `${Number(d.amount).toLocaleString()} ${d.currency || ''}`.trim();
}

function ProofThumb({ url }) {
  const [broken, setBroken] = useState(false);
  const box = { width: 52, height: 52, borderRadius: 10, backgroundColor: colors.hairline, alignItems: 'center', justifyContent: 'center' };
  if (broken) {
    return (
      <View style={box}>
        <Icon name="image" size={22} color={colors.muted2} />
      </View>
    );
  }
  return <Image source={{ uri: mediaUri(toDriveThumbnailUrl(url, 200)) }} style={box} onError={() => setBroken(true)} />;
}

function MonthRow({ m }) {
  const s = STATE[m.status] || STATE.not_yet;
  return (
    <Box style={{ marginBottom: 10, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: s.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={s.icon} size={18} color={s.fg} strokeWidth={2.2} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="label" style={font.bold}>
            {m.period}
          </Text>
          <Text variant="tiny" color={colors.muted} style={{ marginTop: 2 }}>
            {m.status === 'received'
              ? 'The team handed the money to you'
              : m.status === 'on_the_way'
                ? 'Your sponsor paid · the team will hand it over soon'
                : 'Your sponsor has not paid this month yet'}
          </Text>
        </View>
        <View style={{ backgroundColor: s.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text variant="tiny" color={s.fg} style={font.bold}>
            {s.label}
          </Text>
        </View>
      </View>
      {m.received.map((d) => (
        <Pressable
          key={d.id}
          onPress={() => Linking.openURL(viewUrl(d.proofUrl))}
          accessibilityRole="button"
          accessibilityLabel={`Open proof for ${m.period}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, backgroundColor: colors.canvas, borderRadius: 12, padding: 8 }}
        >
          <ProofThumb url={d.proofUrl} />
          <View style={{ flex: 1 }}>
            <Text variant="caption" style={font.bold}>
              {[money(d), d.receivedOn ? `on ${fmtDate(d.receivedOn)}` : null].filter(Boolean).join(' ') || 'Handed over'}
            </Text>
            {d.note ? (
              <Text variant="tiny" color={colors.muted} numberOfLines={2}>
                {d.note}
              </Text>
            ) : null}
          </View>
          <Icon name="eye" size={18} color={colors.muted2} />
        </Pressable>
      ))}
    </Box>
  );
}

export default function MyPaymentsScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [tab, setTab] = useState('months');
  const [data, setData] = useCachedState(`orphan-statement:${user?.id}`);
  const [tickets, setTickets] = useCachedState(`orphan-tickets:${user?.id}`);
  const [tasks, setTasks] = useCachedState(`orphan-tasks:${user?.id}`);
  const [error, setError] = useState(null);

  const loadTasks = useCallback(() => {
    api
      .orphanTasks()
      .then(setTasks)
      .catch(() => {});
  }, [setTasks]);

  useFocusEffect(
    useCallback(() => {
      setError(null);
      loadTasks();
      api
        .orphanStatement()
        .then(setData)
        .catch((e) => setError(e.message));
      api
        .tickets()
        .then(setTickets)
        .catch(() => {});
    }, [setData, setTickets, loadTasks]),
  );

  const child = data?.child;
  const ticketList = tickets?.tickets || [];
  const taskList = tasks?.tasks || [];
  const tasksToDo = taskList.filter((t) => t.status === 'open' || t.status === 'returned').length;
  const sponsor = data?.sponsor;

  return (
    <Page
      band
      withTabBar={false}
      title={child ? child.name : 'My payments'}
      subtitle={child ? `${child.code}${child.location ? ` · ${child.location}` : ''}` : 'Money handed over to you, month by month'}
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
        child ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <ChildPhoto uri={child.photoUrl} name={child.name} size={64} radius={18} />
            <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, backgroundColor: colors.white, borderRadius: 16, padding: 10 }}>
                <Text variant="h2" color={colors.greenDeep} style={font.bold}>
                  {data.totals.monthsReceived}
                </Text>
                <Text variant="tiny" color={colors.greenText}>
                  Months received
                </Text>
              </View>
              <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 16, padding: 10 }}>
                <Text variant="h2" color={colors.white} style={font.bold}>
                  {data.totals.onTheWay}
                </Text>
                <Text variant="tiny" color="rgba(255,255,255,0.85)">
                  On the way
                </Text>
              </View>
            </View>
          </View>
        ) : null
      }
    >
      {sponsor ? (
        <View style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.tint2 || '#F1FAF4', borderRadius: 16, padding: 12 }}>
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="heart" size={17} color={colors.heart} strokeWidth={2.2} />
          </View>
          <Text variant="caption" color={colors.ink} style={{ flex: 1 }}>
            Your sponsor is <Text variant="caption" style={font.bold}>{sponsor.firstName}</Text>
            {sponsor.city ? ` from ${sponsor.city}` : ''}
          </Text>
        </View>
      ) : null}
      <ErrorNote message={error} />
      <Tabs
        items={[
          { key: 'months', label: 'My months' },
          { key: 'tasks', label: `Tasks${tasksToDo ? ` (${tasksToDo})` : ''}` },
          { key: 'help', label: `Complaints${ticketList.length ? ` (${ticketList.length})` : ''}` },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'months' ? (
        <>
          <SectionLabel icon="calendar">Month by month</SectionLabel>
          {!data && !error ? (
            <Loading count={4} />
          ) : data && data.months.length === 0 ? (
            <Empty icon="calendar" title="Nothing yet" text="When your sponsor pays and the team hands over the money, every month shows here with a photo." />
          ) : (
            (data?.months || []).map((m) => <MonthRow key={`${m.year}-${m.month}`} m={m} />)
          )}
        </>
      ) : tab === 'tasks' ? (
        <>
          <SectionLabel icon="note">Tasks from the team</SectionLabel>
          {!tasks ? (
            <Loading count={2} />
          ) : taskList.length === 0 ? (
            <Empty icon="note" title="No tasks" text="When the team asks you for a letter, a school result or a photo, it shows here." />
          ) : (
            taskList.map((t) => <OrphanTaskCard key={`${t.id}-${t.status}`} task={t} onSaved={loadTasks} />)
          )}
        </>
      ) : (
        <>
          <ChatCard />
          <Pressable
            onPress={() => router.push('/tickets/new')}
            accessibilityRole="button"
            style={{ marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.green, borderRadius: 16, paddingVertical: 14 }}
          >
            <Icon name="plus" size={18} color={colors.white} strokeWidth={2.2} />
            <Text variant="label" color={colors.white} style={font.bold}>
              New complaint
            </Text>
          </Pressable>
          <Text variant="tiny" color={colors.muted} style={{ marginTop: 8, textAlign: 'center' }}>
            Money not received? Tell us here — the team replies in the app.
          </Text>
          <SectionLabel icon="ticket">My complaints</SectionLabel>
          {!tickets ? (
            <Loading count={2} />
          ) : ticketList.length === 0 ? (
            <Empty icon="ticket" title="No complaints" text="If something is wrong, tap New complaint." />
          ) : (
            ticketList.map((t) => (
              <Box key={t.id} style={{ marginBottom: 10, padding: 14 }} onPress={() => router.push(`/tickets/${t.id}`)} accessibilityLabel={t.subject}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="label" style={font.bold} numberOfLines={1}>
                      {t.subject}
                    </Text>
                    <Text variant="tiny" color={colors.muted} style={{ marginTop: 2 }}>
                      {fmtDate(t.updatedAt || t.createdAt)}
                    </Text>
                  </View>
                  <StatusPill status={t.status} />
                </View>
              </Box>
            ))
          )}
        </>
      )}
    </Page>
  );
}
