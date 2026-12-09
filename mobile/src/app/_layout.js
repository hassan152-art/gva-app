/**
 * Root layout: fonts, auth provider, and the route stack.
 *
 * Fonts are loaded before the first paint so screens never render in a
 * fallback face — text metrics are what make the screens match the design.
 */
import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { fontAssets } from '../theme/fonts';
import { colors } from '../theme/tokens';
import { AuthProvider, useAuth } from '../hooks/useAuth';
import { ToastProvider } from '../hooks/useToast';
import { InAppNotificationProvider } from '../hooks/useInAppNotifications';
import { hasAfterLogin, setAfterLogin, takeAfterLogin } from '../lib/donorApp';

/** Screens anyone can open without an account. */
const PUBLIC_ROUTES = new Set(['', 'index', 'orphans', 'orphan', 'welcome', 'sign-in', 'sign-up', 'orphan-sign-in', 'invoice', 'help-chat', 'donations', 'profile', 'forgot-password']);
/** Donor tabs a guest may open: they show a "sign in" card instead of the data. */
const GUEST_TAB_PATHS = new Set(['/tickets']);

/**
 * Orphans and the Gaza team use the same app but only see their own pages.
 * home = where they land; allowed = the first URL segments they may open.
 */
const ROLE_HOME = {
  orphan: { home: '/my-payments', allowed: new Set(['my-payments', 'tickets', 'help-chat']) },
  gaza_team: { home: '/gaza', allowed: new Set(['gaza']) },
};
const STAFF_ONLY = new Set(['my-payments', 'gaza']);

SplashScreen.preventAutoHideAsync().catch(() => {});

/**
 * Guests can browse the home page and the children; everything that belongs
 * to a donor asks them to sign in and then comes back to where they were.
 */
function AuthGate() {
  const { signedIn, restoring, user } = useAuth();
  const segments = useSegments();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (restoring) return;
    /** Leave the sign-in screens behind completely, so Back never lands on them again. */
    const goFresh = (to) => {
      if (router.canDismiss()) router.dismissAll();
      router.replace(to);
    };
    // Skip route groups like (tabs): they are folders, not part of the URL.
    const first = segments.find((s) => !s.startsWith('(')) || '';
    const inAuthGroup = first === 'welcome' || first === 'sign-in' || first === 'sign-up' || first === 'orphan-sign-in' || first === 'forgot-password';
    const special = signedIn ? ROLE_HOME[user?.role] : null;
    if (!signedIn && !PUBLIC_ROUTES.has(first) && !GUEST_TAB_PATHS.has(pathname)) {
      if (!hasAfterLogin()) setAfterLogin(pathname);
      router.replace('/sign-in');
    } else if (special) {
      // orphan / Gaza team: always inside their own pages
      if (!special.allowed.has(first)) {
        takeAfterLogin();
        goFresh(special.home);
      }
    } else if (signedIn && inAuthGroup) {
      goFresh(takeAfterLogin() || '/');
    } else if (signedIn && user?.role !== 'admin' && STAFF_ONLY.has(first)) {
      router.replace('/');
    }
  }, [signedIn, restoring, segments, pathname, router, user?.role]);

  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ToastProvider>
          <InAppNotificationProvider>
            <RootNavigation />
          </InAppNotificationProvider>
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

function RootNavigation() {
  const { restoring } = useAuth();

  if (restoring) {
    return <View style={{ flex: 1, backgroundColor: colors.surface }} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.surface }}>
      {/* Dark icons by default (white pages); green pages switch to light on focus. */}
      <StatusBar style="dark" />
      <AuthGate />
      <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.surface },
                  animation: 'fade',
                }}
              >
                <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
                <Stack.Screen name="sign-in" options={{ animation: 'none' }} />
                <Stack.Screen name="sign-up" />
                <Stack.Screen name="forgot-password" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="orphan-sign-in" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="my-payments" options={{ animation: 'fade' }} />
                <Stack.Screen name="gaza" options={{ animation: 'fade' }} />
                {/* The five bottom tabs share one persistent bar (app/(tabs)/_layout.js). */}
                <Stack.Screen name="(tabs)" options={{ animation: 'none' }} />
                <Stack.Screen name="sponsor" />
                <Stack.Screen name="payments" />
                <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="orphan/[id]" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="give" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="requests" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="tickets/new" options={{ animation: 'slide_from_bottom' }} />
                <Stack.Screen name="tickets/[id]" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="help-chat" options={{ animation: 'slide_from_right' }} />
                <Stack.Screen name="checkout" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </View>
  );
}
