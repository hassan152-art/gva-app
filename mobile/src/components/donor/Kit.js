/**
 * Building blocks for the donor screens (home, children, sponsor flow,
 * donations, complaints). Same tokens and Inter faces as the rest of the app.
 *
 * Weights: always use the `font.*` styles below (Inter has one file per
 * weight) — `fontWeight` alone falls back to the system font on Android.
 */
import { useCallback, useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '../Screen';
import { Text } from '../Text';
import { Icon } from '../Icon';
import { designPreview, navigateTab } from '../chrome';
import { colors, radii } from '../../theme/tokens';
import { familyFor } from '../../theme/fonts';
import { MONTHS, STATUS_TONE } from '../../lib/donorApp';
import { mediaUri } from '../../lib/orphanMedia';

export const font = {
  regular: { fontFamily: familyFor('400') },
  medium: { fontFamily: familyFor('500') },
  semi: { fontFamily: familyFor('600') },
  bold: { fontFamily: familyFor('700') },
};

export const shadow = {
  card: Platform.select({
    web: { boxShadow: '0 2px 12px rgba(15, 23, 42, 0.07)' },
    default: { boxShadow: '0 2px 12px rgba(15, 23, 42, 0.07)' },
  }),
  lift: Platform.select({
    web: { boxShadow: '0 8px 24px rgba(10, 93, 52, 0.18)' },
    default: { boxShadow: '0 8px 24px rgba(10, 93, 52, 0.18)' },
  }),
};

const GREEN = [colors.greenDeep, colors.green, colors.greenLight];

/**
 * Status bar icons for the focused screen: 'light' (white) on the green
 * header, 'dark' (black) on white pages. Set on focus because the tabs keep
 * several screens mounted at once.
 */
export function useStatusBar(style) {
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(style, true);
    }, [style]),
  );
}

/**
 * Screen with a header and the tab bar.
 * band = green gradient header (main tabs); otherwise a light title row.
 */
/**
 * fixedHeader (default): the title band (with its search / filters) stays at the top and only the
 * content below it scrolls. fixedHeader={false}: the whole page scrolls (the home page).
 * footer: stays under the scrolling content and above the keyboard (e.g. a chat input).
 */
export function Page({
  title,
  subtitle,
  tab,
  back = false,
  right,
  band = false,
  bandExtra,
  children,
  scrollable = true,
  fixedHeader = true,
  footer,
  scrollRef,
  withTabBar,
  ...rest
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const top = designPreview ? 0 : insets.top;
  useStatusBar(band ? 'light' : 'dark');
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const backBtn = (light) => (
    <Pressable
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={10}
      style={{
        width: 38,
        height: 38,
        borderRadius: 12,
        backgroundColor: light ? 'rgba(255,255,255,0.18)' : colors.canvas,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name="chevleft" size={20} color={light ? colors.white : colors.ink} />
    </Pressable>
  );

  const fixed = fixedHeader && scrollable;
  const header = band ? (
        <LinearGradient
          colors={GREEN}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            marginTop: -top,
            paddingTop: top + 16,
            paddingHorizontal: 20,
            paddingBottom: bandExtra || fixed ? 18 : 34,
            borderBottomLeftRadius: 28,
            borderBottomRightRadius: 28,
            zIndex: 1,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {back ? backBtn(true) : null}
            <View style={{ flex: 1 }}>
              <Text variant="h1" color={colors.white} style={font.bold} numberOfLines={2}>
                {title}
              </Text>
              {subtitle ? (
                <Text variant="caption" color="rgba(255,255,255,0.85)" style={{ marginTop: 3 }}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {right}
          </View>
          {bandExtra ? <View style={{ marginTop: 16 }}>{bandExtra}</View> : null}
        </LinearGradient>
      ) : (
        <View style={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {back ? backBtn(false) : null}
          <View style={{ flex: 1 }}>
            <Text variant="h2" style={font.bold} numberOfLines={2}>
              {title}
            </Text>
            {subtitle ? (
              <Text variant="caption" color={colors.muted} style={{ marginTop: 2 }} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          {right}
        </View>
      );
  const body = <View style={{ paddingHorizontal: 20, paddingBottom: 56, marginTop: band && !bandExtra && !fixed ? -18 : 0 }}>{children}</View>;

  if (fixed) {
    return (
      <Screen tab={tab} onNavigate={(k) => navigateTab(router, k)} scrollable={false} withTabBar={withTabBar}>
        {header}
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" enabled={Boolean(footer)}>
          <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} {...rest}>
            {body}
          </ScrollView>
          {footer}
        </KeyboardAvoidingView>
      </Screen>
    );
  }
  return (
    <Screen tab={tab} onNavigate={(k) => navigateTab(router, k)} scrollable={scrollable} scrollRef={scrollRef} withTabBar={withTabBar} {...rest}>
      {header}
      {body}
    </Screen>
  );
}

export function StatusPill({ status, label, size = 'sm' }) {
  const t = STATUS_TONE[status] || STATUS_TONE.closed;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: t.bg,
        borderRadius: 999,
        paddingHorizontal: size === 'lg' ? 12 : 9,
        paddingVertical: size === 'lg' ? 5 : 3,
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.fg }} />
      <Text variant="tiny" color={t.fg} style={[font.bold, { fontSize: size === 'lg' ? 12 : 11 }]}>
        {label || t.label}
      </Text>
    </View>
  );
}

/** Child photo; the name letters show while it loads and when there is no photo. */
export function ChildPhoto({ uri: rawUri, name, size = 56, radius = 16, width, height }) {
  const uri = mediaUri(rawUri);
  // Remember which URL failed, so a new photo URL gets a fresh chance to load.
  const [brokenUri, setBrokenUri] = useState(null);
  const broken = Boolean(uri) && brokenUri === uri;
  const w = width || size;
  const h = height || size;
  const small = Math.min(w, h) < 90;
  const hasPhoto = Boolean(uri) && !broken;
  const letters =
    String(name || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || '?';
  const letterSize = Math.round(Math.min(w, h) * (small ? 0.36 : 0.26));
  return (
    <View
      style={{ width: w, height: h, borderRadius: radius, overflow: 'hidden' }}
      accessibilityLabel={hasPhoto ? name : `${name || 'Child'}, photo coming soon`}
    >
      <LinearGradient
        colors={[colors.greenLight, colors.greenDeep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text color="#FFFFFF" style={[font.bold, { fontSize: letterSize, lineHeight: Math.round(letterSize * 1.2) }]}>
          {letters}
        </Text>
        {small || hasPhoto ? null : (
          <Text variant="caption" color="rgba(255,255,255,0.85)" style={[font.semi, { marginTop: 4 }]}>
            Photo coming soon
          </Text>
        )}
      </LinearGradient>
      {hasPhoto ? (
        <Image
          source={{ uri }}
          style={{ position: 'absolute', top: 0, left: 0, width: w, height: h }}
          contentFit="cover"
          transition={200}
          onError={() => setBrokenUri(uri)}
        />
      ) : null}
    </View>
  );
}

/** White card with a soft shadow. */
export function Box({ children, style, onPress, accessibilityLabel }) {
  const card = [
    { backgroundColor: colors.surface, borderRadius: radii.card, borderWidth: 1, borderColor: colors.hairline2, padding: 16 },
    shadow.card,
    style,
  ];
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={({ pressed }) => [card, { opacity: pressed ? 0.88 : 1 }]}>
      {children}
    </Pressable>
  ) : (
    <View style={card}>{children}</View>
  );
}

const TONES = {
  ink: { bg: colors.canvas, fg: colors.ink, icon: colors.ink2 },
  green: { bg: '#EAF7EF', fg: colors.greenText, icon: colors.green },
  red: { bg: '#FDECEE', fg: '#B42318', icon: '#D92D20' },
  orange: { bg: colors.orangeTint, fg: colors.orangeInk, icon: colors.orange },
  blue: { bg: '#EEF4FF', fg: '#1D4ED8', icon: '#2563EB' },
};

/** Coloured number tile with an icon. */
export function Stat({ label, value, tone = 'ink', icon, style, onPress }) {
  const t = TONES[tone] || TONES.ink;
  const body = (
    <View style={[{ flex: 1, backgroundColor: t.bg, borderRadius: 18, padding: 12, minHeight: 84 }, style]}>
      {icon ? (
        <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
          <Icon name={icon} size={16} color={t.icon} strokeWidth={2} />
        </View>
      ) : null}
      <Text
        variant="h3"
        color={t.fg}
        // Long values (money) get a smaller size so they never end in "…" (web ignores adjustsFontSizeToFit).
        style={[font.bold, String(value).length > 7 ? { fontSize: 16, lineHeight: 22 } : null]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text variant="tiny" color={colors.muted} style={{ marginTop: 2 }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flex: 1 }}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

/** Summary card that sits on the green header band. */
export function BandCard({ children, style }) {
  return <View style={[{ backgroundColor: colors.surface, borderRadius: 22, padding: 14 }, shadow.lift, style]}>{children}</View>;
}

export function Empty({ icon = 'heart', title, text, action }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 34, paddingHorizontal: 12 }}>
      <LinearGradient colors={['#EAF7EF', '#D7F0E1']} style={{ width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={32} color={colors.green} />
      </LinearGradient>
      <Text variant="bodyStrong" style={[font.bold, { marginTop: 14, textAlign: 'center' }]}>
        {title}
      </Text>
      {text ? (
        <Text variant="caption" color={colors.muted} style={{ marginTop: 6, textAlign: 'center', lineHeight: 19 }}>
          {text}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: 18, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

/* ------------------------------------------------------- skeleton loading */

const BONE = '#E7ECEA';

/** Grey placeholder shapes fade in and out together while a page loads. */
function Pulse({ children, style }) {
  const [v] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const native = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: native }),
        Animated.timing(v, { toValue: 0.5, duration: 700, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View accessibilityRole="progressbar" accessibilityLabel="Loading" style={[{ opacity: v }, style]}>
      {children}
    </Animated.View>
  );
}

/** One placeholder block. */
export function Bone({ w = '100%', h = 12, r = 6, style }) {
  return <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: BONE }, style]} />;
}

const SkelCard = ({ children, style }) => (
  <View style={[{ backgroundColor: colors.surface, borderRadius: 20, padding: 14, marginTop: 12 }, shadow.card, style]}>{children}</View>
);

const SkelRow = ({ avatar = 44 }) => (
  <SkelCard style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <Bone w={avatar} h={avatar} r={13} />
    <View style={{ flex: 1, gap: 8 }}>
      <Bone w="35%" h={10} />
      <Bone w="70%" h={13} />
    </View>
    <Bone w={54} h={22} r={11} />
  </SkelCard>
);

/**
 * Skeleton loading in the shape of the page that is loading:
 * rows (lists), grid (children cards), detail (child page), stats (numbers +
 * rows), request (request cards), chat (complaint thread), child (one child
 * row), account (bank card).
 */
export function Loading({ variant = 'rows', count = 3, cardWidth }) {
  const n = Array.from({ length: count });
  if (variant === 'grid') {
    const w = cardWidth || 160;
    return (
      <Pulse style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {n.map((_, i) => (
          <View key={i} style={[{ width: w, marginBottom: 14, borderRadius: 20, backgroundColor: colors.surface, overflow: 'hidden' }, shadow.card]}>
            <Bone w={w} h={w + 14} r={0} />
            <View style={{ padding: 10, gap: 7 }}>
              <Bone w="40%" h={9} />
              <Bone w="85%" h={12} />
              <Bone w="30%" h={9} />
              <Bone h={30} r={10} style={{ marginTop: 3 }} />
            </View>
          </View>
        ))}
      </Pulse>
    );
  }
  if (variant === 'detail') {
    return (
      <Pulse>
        <Bone h={300} r={24} style={{ marginTop: 8 }} />
        <Bone w="30%" h={11} style={{ marginTop: 18 }} />
        <Bone w="75%" h={20} style={{ marginTop: 10 }} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          {[0, 1, 2].map((i) => (
            <Bone key={i} h={64} r={16} style={{ flex: 1 }} />
          ))}
        </View>
        <SkelCard style={{ gap: 10 }}>
          <Bone w="45%" h={12} />
          <Bone h={10} />
          <Bone w="90%" h={10} />
          <Bone w="60%" h={10} />
        </SkelCard>
        <Bone h={52} r={26} style={{ marginTop: 18 }} />
      </Pulse>
    );
  }
  if (variant === 'stats') {
    return (
      <Pulse>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
          {[0, 1, 2].map((i) => (
            <Bone key={i} h={76} r={18} style={{ flex: 1 }} />
          ))}
        </View>
        {n.map((_, i) => (
          <SkelRow key={i} />
        ))}
      </Pulse>
    );
  }
  if (variant === 'request') {
    return (
      <Pulse>
        {n.map((_, i) => (
          <SkelCard key={i} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Bone w="40%" h={11} />
              <Bone w={64} h={20} r={10} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Bone w={44} h={44} r={13} />
              <View style={{ flex: 1, gap: 7 }}>
                <Bone w="30%" h={9} />
                <Bone w="65%" h={12} />
              </View>
            </View>
            <Bone h={40} r={12} />
          </SkelCard>
        ))}
      </Pulse>
    );
  }
  if (variant === 'chat') {
    return (
      <Pulse>
        <SkelCard style={{ gap: 8 }}>
          <Bone w="55%" h={14} />
          <Bone w="35%" h={10} />
        </SkelCard>
        {[0.78, 0.6, 0.7].map((w, i) => (
          <Bone key={i} w={`${w * 100}%`} h={62} r={18} style={{ marginTop: 12, alignSelf: i % 2 ? 'flex-end' : 'flex-start' }} />
        ))}
      </Pulse>
    );
  }
  if (variant === 'child') {
    return (
      <Pulse>
        <SkelRow avatar={56} />
      </Pulse>
    );
  }
  if (variant === 'account') {
    return (
      <Pulse>
        <Bone h={190} r={22} style={{ marginTop: 4 }} />
      </Pulse>
    );
  }
  return (
    <Pulse>
      {n.map((_, i) => (
        <SkelRow key={i} />
      ))}
    </Pulse>
  );
}

export function ErrorNote({ message }) {
  if (!message) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8, backgroundColor: '#FDECEE', borderRadius: 14, padding: 12, marginVertical: 8 }}>
      <Icon name="alertcircle" size={16} color="#B42318" />
      <Text variant="caption" color="#B42318" style={{ flex: 1 }}>
        {message}
      </Text>
    </View>
  );
}

export function SectionLabel({ children, right, icon }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {icon ? <Icon name={icon} size={16} color={colors.green} strokeWidth={2.1} /> : null}
        <Text variant="label" style={font.bold}>
          {children}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function LinkText({ children, onPress }) {
  return (
    <Text variant="caption" color={colors.green} style={font.bold} onPress={onPress}>
      {children}
    </Text>
  );
}

/** Pill-style chooser (months, filters, categories). */
export function ChoiceChip({ label, on, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: on ? colors.green : colors.hairline,
        backgroundColor: on ? colors.green : colors.surface,
        marginRight: 8,
        marginBottom: 8,
      }}
    >
      <Text variant="caption" color={on ? colors.white : colors.ink2} style={on ? font.bold : font.medium}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Segmented tabs (Months / Payments / Ledger). */
export function Tabs({ items, value, onChange }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.canvas, borderRadius: 14, padding: 4, marginTop: 18 }}>
      {items.map((it) => {
        const on = it.key === value;
        return (
          <Pressable
            key={it.key}
            onPress={() => onChange(it.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[{ flex: 1, paddingVertical: 9, borderRadius: 11, alignItems: 'center', backgroundColor: on ? colors.surface : 'transparent' }, on ? shadow.card : null]}
          >
            <Text variant="caption" color={on ? colors.ink : colors.muted} style={on ? font.bold : font.medium}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const CELL = {
  paid: { bg: '#DDF3E6', fg: colors.greenText },
  partial: { bg: '#FFEBD5', fg: colors.orangeInk },
  unpaid: { bg: '#FDE2E2', fg: '#B42318' },
  none: { bg: colors.canvas, fg: colors.muted2 },
};

/**
 * 12-month tracker for one child and year.
 * invoices: [{ year, month, status }] for that child.
 */
export function MonthTracker({ invoices, year, compact = false }) {
  const byMonth = new Map((invoices || []).filter((i) => i.year === year).map((i) => [i.month, i.status]));
  const now = new Date();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: compact ? 4 : 6 }}>
      {MONTHS.map((m, i) => {
        const st = byMonth.get(i + 1) || 'none';
        const c = CELL[st];
        const isNow = year === now.getFullYear() && i === now.getMonth();
        return (
          <View
            key={m}
            accessibilityLabel={`${m}: ${st === 'none' ? 'no invoice' : st}`}
            style={{
              width: compact ? '14.2%' : '15%',
              flexGrow: 1,
              paddingVertical: compact ? 5 : 7,
              borderRadius: 10,
              backgroundColor: c.bg,
              alignItems: 'center',
              borderWidth: isNow ? 1.5 : 0,
              borderColor: isNow ? colors.ink : 'transparent',
            }}
          >
            <Text variant="tiny" color={c.fg} style={[font.bold, { fontSize: compact ? 10 : 11 }]}>
              {m}
            </Text>
            {!compact ? (
              <Text variant="tiny" color={c.fg} style={{ fontSize: 9, marginTop: 1 }}>
                {st === 'none' ? '—' : st === 'paid' ? 'Paid' : st === 'partial' ? 'Part' : 'Due'}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function TrackerLegend() {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 }}>
      {[
        ['paid', 'Paid'],
        ['partial', 'Partial'],
        ['unpaid', 'Due'],
        ['none', 'No invoice'],
      ].map(([k, l]) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: CELL[k].bg, borderWidth: 1, borderColor: CELL[k].fg }} />
          <Text variant="tiny" color={colors.muted}>
            {l}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 1 → 2 → 3 progress for the payment page. */
export function Steps({ steps, current }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, marginBottom: 4 }}>
      {steps.map((s, i) => {
        const done = i < current;
        const on = i === current;
        return (
          <View key={s} style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ alignItems: 'center', width: 70 }}>
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: done || on ? colors.green : colors.canvas,
                  borderWidth: on ? 3 : 0,
                  borderColor: '#BFE8CF',
                }}
              >
                {done ? (
                  <Icon name="check" size={14} color={colors.white} strokeWidth={2.6} />
                ) : (
                  <Text variant="tiny" color={on ? colors.white : colors.muted} style={font.bold}>
                    {i + 1}
                  </Text>
                )}
              </View>
              <Text variant="tiny" color={on || done ? colors.ink : colors.muted} style={[on ? font.bold : font.medium, { marginTop: 4, fontSize: 11 }]}>
                {s}
              </Text>
            </View>
            {i < steps.length - 1 ? <View style={{ flex: 1, height: 2, backgroundColor: done ? colors.green : colors.hairline, marginBottom: 16 }} /> : null}
          </View>
        );
      })}
    </View>
  );
}

export { GREEN };
