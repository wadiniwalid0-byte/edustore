import { useEffect, useRef } from 'react';
import { supabase } from '../supabase';

const INACTIVITY_LIMIT_MS = 5 * 60 * 1000; // 5 minutes
const STORAGE_KEY = 'edustore_last_activity';

export function useIdleLogout(isAuthenticated: boolean) {
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!supabase) return;

    const logoutUser = async () => {
      localStorage.removeItem(STORAGE_KEY);
      await supabase.auth.signOut();
      window.location.reload();
    };

    const isExpired = () => {
      const lastActivity = localStorage.getItem(STORAGE_KEY);
      return Boolean(lastActivity && Date.now() - Number(lastActivity) >= INACTIVITY_LIMIT_MS);
    };

    // Vérifie dès l'ouverture de la page (avant même que React ne charge la session)
    if (isExpired()) {
      logoutUser();
      return;
    }

    if (!isAuthenticated) return;

    const resetTimer = () => {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(logoutUser, INACTIVITY_LIMIT_MS);
    };

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((event) => window.addEventListener(event, resetTimer, { passive: true }));

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (isExpired()) {
          logoutUser();
        } else {
          resetTimer();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Sauvegarde l'heure exacte au moment où l'utilisateur ferme l'onglet
    const handleBeforeUnload = () => {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    resetTimer();

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isAuthenticated]);
}
