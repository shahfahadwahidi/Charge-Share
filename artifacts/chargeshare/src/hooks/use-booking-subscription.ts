/**
 * useBookingSubscription — Supabase Realtime hook that calls `onUpdate`
 * whenever the booking row or any of its offers change.
 * Returns `isLive: true` while the channel is successfully subscribed.
 * No-ops gracefully in Demo Mode (Supabase not configured).
 */
import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

export function useBookingSubscription(
  bookingId: string | undefined,
  onUpdate: () => void,
): { isLive: boolean } {
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !bookingId) return;

    const channel = supabase
      .channel(`booking-${bookingId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings', filter: `id=eq.${bookingId}` },
        () => { onUpdate(); },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'offers', filter: `booking_id=eq.${bookingId}` },
        () => { onUpdate(); },
      )
      .subscribe((status) => {
        setIsLive(status === 'SUBSCRIBED');
      });

    return () => {
      setIsLive(false);
      void supabase.removeChannel(channel);
    };
  }, [bookingId, onUpdate]);

  return { isLive };
}

/**
 * useNegotiationsSubscription — subscribes to any INSERT/UPDATE on
 * the bookings table so the owner's negotiations list stays current.
 */
export function useNegotiationsSubscription(onUpdate: () => void): { isLive: boolean } {
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel('negotiations-global')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookings' },
        () => { onUpdate(); },
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'offers' },
        () => { onUpdate(); },
      )
      .subscribe((status) => {
        setIsLive(status === 'SUBSCRIBED');
      });

    return () => {
      setIsLive(false);
      void supabase.removeChannel(channel);
    };
  }, [onUpdate]);

  return { isLive };
}
