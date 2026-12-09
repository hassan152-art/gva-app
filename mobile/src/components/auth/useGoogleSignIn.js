/** "Continue with Google" for any screen: busy flag + onPress that signs in (or makes the account). */
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { getGoogleIdToken } from '../../lib/googleSignIn';

export function useGoogleSignIn() {
  const { signInWithGoogle } = useAuth();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  async function onPress() {
    if (busy) return;
    setBusy(true);
    try {
      const idToken = await getGoogleIdToken();
      if (!idToken) return; // closed the account picker
      await signInWithGoogle(idToken);
      // AuthGate (app/_layout.js) takes the donor back to where they were going.
    } catch (e) {
      showToast({ message: e.message || 'Google sign-in failed', tone: 'error' });
    } finally {
      setBusy(false);
    }
  }

  return { onPress, busy };
}
