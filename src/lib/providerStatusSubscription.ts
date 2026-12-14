import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';

export type UserStatus = 'available' | 'busy' | 'offline';

// Header and map controls must share one subscription per signed-in account.
export function createProviderStatusSubscriptions(
  client: Pick<SupabaseClient, 'channel' | 'removeChannel'>,
  onStatus: (status: UserStatus) => void,
) {
  const subscriptions = new Map<string, { channel: RealtimeChannel; users: number }>();
  let generation = 0;

  return (userId: string) => {
    let subscription = subscriptions.get(userId);
    if (!subscription) {
      // A released channel can still be closing asynchronously during remount.
      const channel = client.channel(`provider_status_sync_${userId}_${++generation}`)
        .on('postgres_changes', {
          event: 'UPDATE', schema: 'public', table: 'profiles', filter: `user_id=eq.${userId}`,
        }, (payload) => {
          const next = payload.new?.estado;
          if (next === 'available' || next === 'busy' || next === 'offline') onStatus(next);
        })
        .subscribe();
      subscription = { channel, users: 0 };
      subscriptions.set(userId, subscription);
    }
    subscription.users += 1;
    const current = subscription;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      current.users -= 1;
      if (current.users === 0) {
        subscriptions.delete(userId);
        void client.removeChannel(current.channel);
      }
    };
  };
}