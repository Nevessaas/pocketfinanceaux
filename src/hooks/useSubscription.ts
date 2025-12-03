import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';

type SubscriptionStatus = 'active' | 'canceled' | 'expired' | 'pending' | null;

interface Subscription {
  id: string;
  email: string;
  customer_name: string | null;
  product_name: string | null;
  status: SubscriptionStatus;
  created_at: string;
}

export function useSubscription(userEmail: string | undefined) {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    if (!userEmail) {
      setLoading(false);
      setHasAccess(false);
      return;
    }

    const checkSubscription = async () => {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('email', userEmail)
        .eq('status', 'active')
        .maybeSingle();

      if (error) {
        console.error('Erro ao verificar assinatura:', error);
        setHasAccess(false);
      } else if (data) {
        setSubscription(data as Subscription);
        setHasAccess(true);
      } else {
        setHasAccess(false);
      }
      
      setLoading(false);
    };

    checkSubscription();
  }, [userEmail]);

  return { subscription, loading, hasAccess };
}
