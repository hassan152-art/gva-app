/**
 * "Continue with Google" on Android. Google shows the account picker and gives an ID token;
 * our server checks it (POST /auth/google) and signs the donor in or makes their account.
 *
 * Needs EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (the "Web application" OAuth client ID from Google Cloud)
 * at build time, plus an "Android" OAuth client for package org.gazavirtualadoption.app with the
 * app's signing SHA-1. Until then the button explains that Google sign-in is coming soon.
 */
import { Platform } from 'react-native';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

export const googleAvailable = Platform.OS === 'android' && Boolean(WEB_CLIENT_ID);

export const GOOGLE_NOT_READY = 'Google sign-in is coming soon. Please use your email for now.';

let configured = false;

/** Returns Google's ID token, or null if the person closed the account picker. */
export async function getGoogleIdToken() {
  if (!googleAvailable) throw new Error(GOOGLE_NOT_READY);
  // Loaded only on Android, so the web preview never needs the native module.
  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = require('@react-native-google-signin/google-signin');
  if (!configured) {
    GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
    configured = true;
  }
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Always show the account picker, so a shared phone can choose another account.
    await GoogleSignin.signOut().catch(() => {});
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) return null;
    if (!res.data?.idToken) throw new Error('Google did not return your account. Please try again.');
    return res.data.idToken;
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return null;
    if (isErrorWithCode(e) && e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error('Google Play services are needed for Google sign-in.');
    throw e instanceof Error ? e : new Error('Google sign-in failed. Please try again.');
  }
}
