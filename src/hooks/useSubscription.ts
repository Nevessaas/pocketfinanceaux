import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

const SUBSCRIPTION_CACHE_KEY = 'pocketfinance_subscription';
const CACHE_DURATION = 1000 * 60 * 60 * 24; // 24 hours

interface SubscriptionCache {
  hasAccess: boolean;
  timestamp: number;
  email?: string;
}

export function useSubscription(email?: string) {
  const [hasAccess, setHasAccess] = useState(true); // Default to true for offline-first
  const [loading, setLoading] = useState(false);
  const [isOnline] = useState(navigator.onLine);

  useEffect(() => {
    if (!email) {
      // No email = no subscription check needed (free tier)
      setHasAccess(true);
      setLoading(false);
      return;
    }

    const checkSubscription = async () => {
      // Load from cache first
      const cachedData = loadFromCache(email);
      
      if (cachedData) {
        setHasAccess(cachedData.hasAccess);
        
        // If offline or cache is fresh, don't check online
        if (!isOnline || isCacheFresh(cachedData.timestamp)) {
          setLoading(false);
          return;
        }
      }

      // If online and cache is stale (or missing), verify with Supabase
      if (isOnline) {
        setLoading(true);
        try {
          const { data, error } = await supabase
            .from('subscriptions')
            .select('status')
            .eq('email', email)
            .eq('status', 'active')
            .maybeSingle();

          if (error) {
            console.error('Error checking subscription:', error);
            // On error, use cached value or default to true (offline-first)
            setHasAccess(cachedData?.hasAccess ?? true);
          } else {
            const accessGranted = !!data;
            setHasAccess(accessGranted);
            
            // Cache the result
            saveToCache(email, accessGranted);
          }
        } catch (error) {
          console.error('Network error checking subscription:', error);
          // On network error, use cache or default to true
          setHasAccess(cachedData?.hasAccess ?? true);
        }
        setLoading(false);
      } else {
        // Offline: use cache or default to true
        setHasAccess(cachedData?.hasAccess ?? true);
        setLoading(false);
      }
    };

    checkSubscription();
  }, [email, isOnline]);

  return { hasAccess, loading };
}

function loadFromCache(email: string): SubscriptionCache | null {
  try {
    const cached = localStorage.getItem(`${SUBSCRIPTION_CACHE_KEY}_${email}`);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (error) {
    console.error('Error loading subscription cache:', error);
  }
  return null;
}

function saveToCache(email: string, hasAccess: boolean) {
  try {
    const cacheData: SubscriptionCache = {
      hasAccess,
      timestamp: Date.now(),
      email
    };
    localStorage.setItem(`${SUBSCRIPTION_CACHE_KEY}_${email}`, JSON.stringify(cacheData));
  } catch (error) {
    console.error('Error saving subscription cache:', error);
  }
}

function isCacheFresh(timestamp: number): boolean {
  return Date.now() - timestamp < CACHE_DURATION;
}
