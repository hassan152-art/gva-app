/**
 * GVA helper chatbot. Anyone can ask (signed in or not); answers come from POST /app/help-chat.
 * Quick questions as chips, and buttons that open the right page (Pay now, Make a complaint …).
 */
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { api } from '../api/client';
import { useAuth } from '../hooks/useAuth';
import { Text } from '../components/Text';
import { Icon } from '../components/Icon';
import { Page, font } from '../components/donor/Kit';
import { colors } from '../theme/tokens';
import { setAfterLogin } from '../lib/donorApp';

const START = ['How do I sponsor a child?', 'How do I pay?', 'Is my payment approved?', 'Did my money reach the child?', 'Talk to the team'];

function Bubble({ m }) {
  const mine = m.from === 'me';
  return (
    <View style={{ flexDirection: 'row', justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: 10, gap: 8 }}>
      {!mine ? (
        <View style={{ width: 30, height: 30, borderRadius: 10, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
          <Icon name="help" size={16} color={colors.green} strokeWidth={2.2} />
        </View>
      ) : null}
      <View
        style={{
          maxWidth: '80%',
          paddingHorizontal: 14,
          paddingVertical: 10,
          borderRadius: 18,
          borderTopLeftRadius: mine ? 18 : 6,
          borderTopRightRadius: mine ? 6 : 18,
          backgroundColor: mine ? colors.green : colors.canvas,
        }}
      >
        <Text variant="caption" color={mine ? colors.white : colors.ink} style={{ lineHeight: 20 }}>
          {m.text}
        </Text>
      </View>
    </View>
  );
}

export default function HelpChatScreen() {
  const router = useRouter();
  const { signedIn, user } = useAuth();
  const scrollRef = useRef(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const first = user?.fullName ? ` ${String(user.fullName).split(' ')[0]}` : '';
  const [messages, setMessages] = useState([
    {
      from: 'bot',
      text: `Assalam o Alaikum${first}! I'm the GVA helper. Ask me anything about sponsoring, paying or your payments. You can write in English or Roman Urdu.`,
      chips: START,
      actions: [],
    },
  ]);

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd?.({ animated: true }), 60);
    return () => clearTimeout(t);
  }, [messages, busy]);

  async function send(question) {
    const q = String(question || '').trim();
    if (!q || busy) return;
    setText('');
    setMessages((cur) => [...cur.map((m) => ({ ...m, chips: [] })), { from: 'me', text: q }]);
    setBusy(true);
    try {
      const r = await api.helpChat(q);
      setMessages((cur) => [...cur, { from: 'bot', text: r.reply, chips: r.chips || [], actions: r.actions || [] }]);
    } catch {
      setMessages((cur) => [
        ...cur,
        { from: 'bot', text: 'Sorry, I could not connect. Please check your internet and try again.', chips: [q], actions: [] },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function open(a) {
    if (a.needsSignIn && !signedIn) {
      setAfterLogin(a.to);
      router.push('/sign-in');
      return;
    }
    if (a.to === '/sign-in') setAfterLogin('/help-chat');
    router.push(a.to);
  }

  const last = messages[messages.length - 1];
  const input = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 8,
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 12,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
        backgroundColor: colors.surface,
      }}
    >
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Type your question…"
        placeholderTextColor={colors.placeholder}
        multiline
        maxLength={500}
        accessibilityLabel="Your question"
        submitBehavior="submit"
        returnKeyType="send"
        onSubmitEditing={() => send(text)}
        onKeyPress={(e) => {
          // Web / keyboards with Enter: Enter sends, Shift+Enter makes a new line.
          if (e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) {
            e.preventDefault?.();
            send(text);
          }
        }}
        style={{
          flex: 1,
          minHeight: 46,
          maxHeight: 110,
          borderRadius: 16,
          backgroundColor: colors.canvas,
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: 12,
          fontSize: 15,
          color: colors.ink,
          fontFamily: font.regular.fontFamily,
          outlineStyle: 'none',
        }}
      />
      <Pressable
        onPress={() => send(text)}
        disabled={!text.trim() || busy}
        accessibilityRole="button"
        accessibilityLabel="Send"
        style={{
          width: 46,
          height: 46,
          borderRadius: 16,
          backgroundColor: text.trim() && !busy ? colors.green : colors.hairline,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon name="arrow" size={20} color={colors.white} strokeWidth={2.4} />
      </Pressable>
    </View>
  );

  return (
    <Page back band withTabBar={false} title="Chat with us" subtitle="GVA helper · replies instantly" scrollRef={scrollRef} footer={input} keyboardShouldPersistTaps="handled">
      <View style={{ height: 16 }} />
      {messages.map((m, i) => (
        <View key={i}>
          <Bubble m={m} />
          {m.from === 'bot' && m.actions?.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginLeft: 38, marginTop: -2, marginBottom: 12 }}>
              {m.actions.map((a) => (
                <Pressable
                  key={a.label}
                  onPress={() => open(a)}
                  accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.green, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}
                >
                  <Text variant="tiny" color={colors.white} style={font.bold}>
                    {a.label}
                  </Text>
                  <Icon name="arrow" size={13} color={colors.white} strokeWidth={2.4} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ))}
      {busy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 38, marginBottom: 10 }}>
          <ActivityIndicator size="small" color={colors.green} />
          <Text variant="tiny" color={colors.muted}>
            Typing…
          </Text>
        </View>
      ) : null}
      {!busy && last?.from === 'bot' && last.chips?.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginLeft: 38, marginTop: 2 }}>
          {last.chips.map((c) => (
            <Pressable
              key={c}
              onPress={() => send(c)}
              accessibilityRole="button"
              style={{ borderWidth: 1, borderColor: colors.green, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, backgroundColor: colors.surface }}
            >
              <Text variant="tiny" color={colors.greenText} style={font.semi}>
                {c}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </Page>
  );
}
