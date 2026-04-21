import { useState, useEffect } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

const SESSION_KEY = 'pocketfinance_session';
const USER_KEY = 'pocketfinance_user';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    // Load cached session from localStorage first (offline-first)
    const loadCachedSession = () => {
      try {
        const cachedSession = localStorage.getItem(SESSION_KEY);
        const cachedUser = localStorage.getItem(USER_KEY);
        
        if (cachedSession && cachedUser) {
          const parsedSession = JSON.parse(cachedSession);
          const parsedUser = JSON.parse(cachedUser);
          
          // Check if session is still valid (not expired)
          if (parsedSession.expires_at && parsedSession.expires_at > Date.now() / 1000) {
            setSession(parsedSession);
            setUser(parsedUser);
            return true;
          }
        }
      } catch (error) {
        console.error('Error loading cached session:', error);
      }
      return false;
    };

    const initAuth = async () => {
      // Always load cache first for offline-first experience
      const hasCachedSession = loadCachedSession();
      
      if (!isOnline) {
        // If offline, use only cached data
        setLoading(false);
        return;
      }

      // If online, try to refresh session from Supabase
      try {
        const { data: { session: freshSession } } = await supabase.auth.getSession();
        
        if (freshSession) {
          // Update with fresh session
          setSession(freshSession);
          setUser(freshSession.user);
          
          // Cache for offline use
          localStorage.setItem(SESSION_KEY, JSON.stringify(freshSession));
          localStorage.setItem(USER_KEY, JSON.stringify(freshSession.user));
        } else if (!hasCachedSession) {
          // No session online or cached
          setSession(null);
          setUser(null);
        }
      } catch (error) {
        console.error('Error fetching session:', error);
        // Keep cached session if online fetch fails
      }
      
      setLoading(false);
    };

    // Set up auth state listener only if online
    let subscription: { unsubscribe: () => void } | null = null;
    
    if (isOnline) {
      const { data } = supabase.auth.onAuthStateChange(
        async (event, session) => {
          setSession(session);
          setUser(session?.user ?? null);
          
          // Cache session for offline use
          if (session) {
            localStorage.setItem(SESSION_KEY, JSON.stringify(session));
            localStorage.setItem(USER_KEY, JSON.stringify(session.user));
          } else {
            localStorage.removeItem(SESSION_KEY);
            localStorage.removeItem(USER_KEY);
          }
          
          setLoading(false);
        }
      );
      subscription = data.subscription;
    }

    initAuth();

    return () => {
      subscription?.unsubscribe();
    };
  }, [isOnline]);

  const signIn = async (email: string, password: string) => {
    if (!isOnline) {
      return { error: new Error('Você precisa estar online para fazer login') };
    }
    
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    
    if (data?.session) {
      // Cache session immediately
      localStorage.setItem(SESSION_KEY, JSON.stringify(data.session));
      localStorage.setItem(USER_KEY, JSON.stringify(data.session.user));
    }
    
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    if (!isOnline) {
      return { error: new Error('Você precisa estar online para criar uma conta') };
    }
    
    const redirectUrl = `${window.location.origin}/`;
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: redirectUrl }
    });
    return { error };
  };

  const signOut = async () => {
    if (isOnline) {
      await supabase.auth.signOut();
    }
    
    // Always clear local cache
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(USER_KEY);
    setSession(null);
    setUser(null);
    
    return { error: null };
  };

  return { 
    user, 
    session, 
    loading, 
    isOnline,
    signIn, 
    signUp, 
    signOut 
  };
}
