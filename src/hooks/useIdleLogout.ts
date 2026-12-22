import { useEffect, useRef } from 'react';
import { supabase } from '../utils/supabase/client'; // Vérifie le chemin de ton client Supabase

const INACTIVITY_LIMIT_MS = 5 * 60 * 1000; // 5 minutes (en millisecondes)
const STORAGE_KEY = 'edustore_last_activity';

export function useIdleLogout(isAuthenticated: boolean) {
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }

    const logoutUser = async () => {
      localStorage.removeItem(STORAGE_KEY);
      await supabase.auth.signOut();
      window.location.reload();
    };

    // Vérifie si plus de 5 min se sont écoulées (ex: fenêtre fermée puis rouverte)
    const checkStoredInactivity = () => {
      const lastActivity = localStorage.getItem(STORAGE_KEY);
      if (lastActivity && Date.now() - Number(lastActivity) >= INACTIVITY_LIMIT_MS) {
        logoutUser();
        return true;
      }
      return false;
    };

    if (checkStoredInactivity()) return;

    const resetTimer = () => {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(logoutUser, INACTIVITY_LIMIT_MS);
    };

    const events = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    events.forEach((event) => window.addEventListener(event, resetTimer, { passive: true }));

    // Vérifie aussi quand l'utilisateur revient sur l'onglet
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (!checkStoredInactivity()) resetTimer();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    resetTimer();

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated]);
}
