/**
 * App chrome: status bar, bottom tab bar, and the logo lockup.
 *
 * The board draws the iOS status bar and home indicator as part of the frame.
 * On a real device those belong to the OS, so they render only when
 * EXPO_PUBLIC_DESIGN_PREVIEW is set — the visual-parity harness turns that on
 * so screenshots are comparable to the design exports.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, Text as RNText, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, layout } from '../theme/tokens';
import { familyFor } from '../theme/fonts';
import { Icon, LogoMark, PATHS } from './Icon';
import { useAuth } from '../hooks/useAuth';

export const designPreview = process.env.EXPO_PUBLIC_DESIGN_PREVIEW === '1';

/* ------------------------------------------------------------ status bar */

/**
 * Status bar, drawn at the design's exact coordinates so the preview matches
 * the frame pixel for pixel: one 390x52 SVG with a viewBox in frame units, so
 * every shape below can use the spec's numbers directly.
 */
export function StatusBarMock({ time = '9:41' }) {
  if (!designPreview) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 390, height: 52 }}>
      {/* dynamic island: rect 132x31 r15.5 at (129, 12.5) */}
      <Svg width={390} height={52} viewBox="0 0 390 52" style={{ position: 'absolute' }}>
        <Rect x={129} y={12.5} width={132} height={31} rx={15.5} fill={colors.statusBarPill} />

        {/* cellular: 3x3/5/7/9 rounded bars at x 298/302.4/306.8/311.2 */}
        <Rect x={298} y={37} width={3} height={3} rx={1} fill={colors.ink} />
        <Rect x={302.4} y={35} width={3} height={5} rx={1} fill={colors.ink} />
        <Rect x={306.8} y={33} width={3} height={7} rx={1} fill={colors.ink} />
        <Rect x={311.2} y={31} width={3} height={9} rx={1} fill={colors.ink} />

        {/* wifi: two arcs + dot */}
        <Path d="M322 31.6 A10 10 0 0 1 335.2 31.6" stroke={colors.ink} strokeWidth={1.9} fill="none" strokeLinecap="round" />
        <Path d="M325.4 35.3 A5.4 5.4 0 0 1 331.8 35.3" stroke={colors.ink} strokeWidth={1.9} fill="none" strokeLinecap="round" />
        <Circle cx={328.6} cy={38.7} r={1.3} fill={colors.ink} />

        {/* battery: body 21x10.4 r3.2, fill 14.4x5.8 r1.8, nub */}
        <Rect x={341} y={27.8} width={21} height={10.4} rx={3.2} stroke={colors.ink} strokeWidth={1.1} fill="none" />
        <Rect x={343.4} y={30.1} width={14.4} height={5.8} rx={1.8} fill={colors.ink} />
        <Path d="M363.5 31.4 V34.4" stroke={colors.ink} strokeWidth={1.6} strokeLinecap="round" />
      </Svg>

      {/* time: text box 29x17 at (30, 24.4), 14/600 */}
      <RNText
        allowFontScaling={false}
        style={{
          position: 'absolute',
          left: 30,
          top: 24.4,
          width: 40,
          height: 17,
          fontFamily: familyFor('600'),
          fontSize: 14,
          lineHeight: 17,
          color: colors.ink,
        }}
      >
        {time}
      </RNText>
    </View>
  );
}

/* ------------------------------------------------------- home indicator */

export function HomeIndicator() {
  if (!designPreview) return null;
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: 129, top: layout.homeIndicatorY, width: 132, height: 5 }}
    >
      <View
        style={{ width: 132, height: 5, borderRadius: 2.5, backgroundColor: colors.homeIndicator }}
      />
    </View>
  );
}

/* ------------------------------------------------------------- tab bar */

/**
 * Bottom navigation: Home / Sponsor / Payments / Profile.
 *
 * Four tabs — the same count and the same bar geometry, active pill, icon slot
 * and label treatment as the design board, so the bar is a 1:1 structural match
 * once the tab set matches the product.
 */
const TABS = [
  { key: 'home', label: 'Home', icon: 'home' },
  { key: 'children', label: 'Children', icon: 'users' },
  { key: 'donations', label: 'Donations', icon: 'receipt' },
  { key: 'help', label: 'Help', icon: 'help' },
  { key: 'profile', label: 'Profile', icon: 'user' },
];

/** Where each tab lives. Kept here so every screen navigates identically. */
export const TAB_ROUTES = {
  home: '/',
  children: '/orphans/all',
  donations: '/donations',
  help: '/tickets',
  profile: '/profile',
  // legacy keys still used by older screens
  sponsor: '/orphans/all',
  payments: '/donations',
};

/**
 * Tab handler for pages outside the tabs navigator (it has its own bar in
 * app/(tabs)/_layout.js); screens pass their router in.
 */
export function navigateTab(router, key) {
  const route = TAB_ROUTES[key];
  // From a page opened on top of the tabs (child details, payment, …) this
  // goes back to the tabs and switches to the chosen one.
  if (route && router) router.navigate(route);
}

/**
 * Instagram-style bar: a slim white floating pill, dark icons only, the
 * active tab in a black capsule with a white filled icon, and the profile tab
 * as a round avatar (white ring when active).
 */
const BAR = {
  pill: '#FFFFFF',
  active: '#111418', // black capsule behind the active tab
  activeIcon: '#FFFFFF', // white icon on it
  icon: '#111418',
  border: '#E6EAE8',
  height: 58,
  capsuleW: 66,
  capsuleH: 42,
  side: 14,
  bottom: 10,
  iconSize: 24,
};

/** Outline icon when idle; solid (Instagram-style) when active. */
function TabIcon({ name, on }) {
  const size = BAR.iconSize;
  if (!on) return <Icon name={name} size={size} color={BAR.icon} strokeWidth={2} />;
  const sw = 2 / (size / 24);
  const P = PATHS[name] || [];
  const solid = (d, k) => <Path key={k} d={d} fill={BAR.activeIcon} stroke={BAR.activeIcon} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />;
  const line = (d, k) => <Path key={k} d={d} fill="none" stroke={BAR.activeIcon} strokeWidth={sw * 1.15} strokeLinejoin="round" strokeLinecap="round" />;
  const cut = (d, k) => <Path key={k} d={d} fill="none" stroke={BAR.active} strokeWidth={sw * 1.1} strokeLinejoin="round" strokeLinecap="round" />;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'receipt' || name === 'help'
        ? [solid(P[0], 0), ...P.slice(1).map((d, i) => cut(d, i + 1))]
        : name === 'users'
          ? // front child solid, the one behind as a bold outline
            [solid(P[0], 0), solid(P[1], 1), ...P.slice(2).map((d, i) => line(d, i + 2))]
          : P.map((d, i) => solid(d, i))}
    </Svg>
  );
}

/** Profile tab: round avatar with the donor's initial (person icon for guests). */
function AvatarTab({ on }) {
  const { user } = useAuth();
  const initial = (user?.fullName || user?.name || '').trim().charAt(0).toUpperCase();
  if (!initial) return <TabIcon name="user" on={on} />;
  return (
    <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: on ? 2 : 0, borderColor: BAR.activeIcon, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: on ? 23 : 27, height: on ? 23 : 27, borderRadius: 14, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
        <RNText style={{ color: '#fff', fontSize: on ? 11 : 12, fontFamily: familyFor('700'), fontWeight: '700' }}>{initial}</RNText>
      </View>
    </View>
  );
}

const NATIVE = Platform.OS !== 'web';
const PAD = 8;
/** Older screens still pass these keys. */
const KEY_ALIAS = { sponsor: 'children', payments: 'donations' };

/** One tab: shrinks while pressed, springs back, and pops when it becomes active. */
function TabButton({ tab, on, onPress }) {
  const [scale] = useState(() => new Animated.Value(1));
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    if (on) {
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.16, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
        Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: NATIVE }),
      ]).start();
    }
  }, [on, scale]);
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => Animated.timing(scale, { toValue: 0.84, duration: 90, useNativeDriver: NATIVE }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: NATIVE }).start()}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={tab.label}
      hitSlop={4}
      style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        {tab.key === 'profile' ? <AvatarTab on={on} /> : <TabIcon name={tab.icon} on={on} />}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Floating bottom bar, Instagram (iPhone) style: it floats over the page, the
 * grey capsule slides to the tapped tab with a spring, the icon pops, and the
 * phone gives a light tap.
 */
export function TabBar({ active = 'home', onNavigate, bottomInset = 0 }) {
  const current = KEY_ALIAS[active] || active;
  const index = Math.max(0, TABS.findIndex((t) => t.key === current));
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  const placed = useRef(false);
  const slot = width ? (width - PAD * 2) / TABS.length : 0;
  const capW = Math.min(BAR.capsuleW, slot);
  const target = PAD + index * slot + (slot - capW) / 2;

  useEffect(() => {
    if (!width) return;
    if (!placed.current) {
      placed.current = true;
      x.setValue(target);
      return;
    }
    Animated.spring(x, { toValue: target, damping: 21, stiffness: 230, mass: 0.85, useNativeDriver: NATIVE }).start();
  }, [target, width, x]);

  const press = (key) => {
    if (key !== current && NATIVE) Haptics.selectionAsync().catch(() => {});
    onNavigate?.(key);
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: layout.navHeight + bottomInset,
        paddingBottom: bottomInset + BAR.bottom,
        justifyContent: 'flex-end',
      }}
    >
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          height: BAR.height,
          width: '100%',
          maxWidth: layout.width - BAR.side * 2,
          alignSelf: 'center',
          paddingHorizontal: PAD,
          borderRadius: BAR.height / 2,
          backgroundColor: BAR.pill,
          borderWidth: 1,
          borderColor: BAR.border,
          shadowColor: '#0B2A1C',
          shadowOpacity: 0.14,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 8 },
          elevation: 14,
        }}
      >
        {width ? (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: (BAR.height - 2 - BAR.capsuleH) / 2,
              width: capW,
              height: BAR.capsuleH,
              borderRadius: BAR.capsuleH / 2,
              backgroundColor: BAR.active,
              transform: [{ translateX: x }],
            }}
          />
        ) : null}
        {TABS.map((tab) => (
          <TabButton key={tab.key} tab={tab} on={tab.key === current} onPress={() => press(tab.key)} />
        ))}
      </View>
    </View>
  );
}

/* ---------------------------------------------------------- logo lockup */

/**
 * Official lockup: shield + GLOBAL VIRTUAL ADOPTION (606×254).
 * Same file as {@link OFFICIAL_LOGO_URL} in `constants/brand.js` (`assets/logo.png`).
 *
 * `width` sets the rendered width; the height follows the artwork's aspect ratio.
 */
export const LOGO_ASPECT = 254 / 606;

export function LogoLockup({ width = 132, style, alt = 'Gaza Virtual Adoption' }) {
  return (
    <Image
      source={require('../../assets/logo.png')}
      style={[{ width, height: width * LOGO_ASPECT }, style]}
      resizeMode="contain"
      accessibilityLabel={alt}
    />
  );
}

/**
 * Compact header for the scrolled Home state: the same official lockup at a
 * smaller width. (A wide wordmark cannot shrink indefinitely, so this is the
 * smallest size at which the artwork still reads.)
 */
export function CompactBrand({ width = 104, style }) {
  return <LogoLockup width={width} style={style} />;
}

export default { StatusBarMock, HomeIndicator, TabBar, LogoLockup, CompactBrand, designPreview };
