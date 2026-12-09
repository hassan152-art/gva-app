import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { clearAuthSession, getActiveUser, getAuthToken } from '@/lib/api';
import { isAuthBypassed } from '@/lib/authBypass';

/** This website is only for the GVA team: a donor / Gaza team session is signed out first. */
function SignOutNotAdmin() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    clearAuthSession();
    setDone(true);
  }, []);
  return done ? <Navigate to="/login" replace state={{ notAdmin: true }} /> : null;
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const token = getAuthToken();

  if (!token && !isAuthBypassed()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (token && !isAuthBypassed() && getActiveUser()?.role !== 'admin') {
    return <SignOutNotAdmin />;
  }

  return children;
}
