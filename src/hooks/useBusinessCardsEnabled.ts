import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export function useBusinessCardsEnabled() {
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkBusinessCardsEnabled();
  }, []);

  const checkBusinessCardsEnabled = async () => {
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('enable_business_cards')
        .maybeSingle();

      if (error) {
        setEnabled(true);
        return;
      }

      setEnabled(data?.enable_business_cards ?? true);
    } catch (error) {
      setEnabled(true);
    } finally {
      setLoading(false);
    }
  };

  return { enabled, loading };
}
