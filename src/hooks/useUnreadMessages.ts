import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ENCRYPTED_MESSAGE_PREFIX } from '@/lib/messagingCrypto';
import { fetchPeerNames } from '@/lib/webPush';
interface Conversation { id: string; sender_id: string; sender_apodo: string; last_message: string; last_message_time: string; unread_count: number }
interface Inbox { unreadCount: number; conversations: Conversation[]; loading: boolean; currentUserId: string | null; refresh: () => Promise<void>; markAsRead: (senderId: string) => Promise<void> }
const Context = createContext<Inbox | null>(null);
export function UnreadMessagesProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const revision = useRef(0);
  const alive = useRef(true);
  const refresh = async () => {
    const version = ++revision.current;
    const { data: { user } } = await supabase.auth.getUser();
    if (!alive.current || version !== revision.current) return;
    setCurrentUserId(user?.id ?? null);
    if (!user) { setConversations([]); setLoading(false); return; }
    const { data, error } = await supabase.rpc('messaging_inbox');
    if (!alive.current || version !== revision.current) return;
    if (!error) {
      const rows = (data ?? []).map(row => ({ ...row, id: row.sender_id, unread_count: Number(row.unread_count), last_message: row.last_message.startsWith(ENCRYPTED_MESSAGE_PREFIX) ? 'Mensaje cifrado' : row.last_message }));
      const unresolvedIds = rows.filter(r => !r.sender_apodo || r.sender_apodo === 'Usuario').map(r => r.sender_id);
      const names = unresolvedIds.length ? await fetchPeerNames(unresolvedIds) : {};
      if (!alive.current || version !== revision.current) return;
      setConversations(rows.map(r => ({ ...r, sender_apodo: names[r.sender_id] || r.sender_apodo || 'Usuario' })));
    }
    setLoading(false);
  };
  const markAsRead = async (senderId: string) => {
    if (!currentUserId) return;
    const { error } = await supabase.from('messages').update({ is_read: true }).eq('receiver_id', currentUserId).eq('sender_id', senderId).eq('is_read', false);
    if (!error) await refresh();
  };
  useEffect(() => {
    alive.current = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let stopped = false;
    const setup = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (stopped) return;
      if (channel) { void supabase.removeChannel(channel); channel = undefined; }
      if (user) channel = supabase.channel(`inbox-${crypto.randomUUID()}`).on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => void refresh()).on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_members', filter: `user_id=eq.${user.id}` }, () => void refresh()).subscribe(status => { if (status === 'SUBSCRIBED') void refresh(); });
      await refresh();
    };
    void setup();
    const { data: listener } = supabase.auth.onAuthStateChange(() => { window.setTimeout(() => { if (!stopped) void setup(); }, 0); });
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('online', visible); document.addEventListener('visibilitychange', visible);
    return () => { stopped = true; alive.current = false; if (channel) void supabase.removeChannel(channel); listener.subscription.unsubscribe(); window.removeEventListener('online', visible); document.removeEventListener('visibilitychange', visible); };
  }, []);
  return createElement(Context.Provider, { value: { unreadCount: conversations.reduce((sum, c) => sum + c.unread_count, 0), conversations, loading, currentUserId, refresh, markAsRead } }, children);
}
export function useUnreadMessages() {
  const inbox = useContext(Context);
  if (!inbox) throw new Error('La bandeja requiere UnreadMessagesProvider.');
  return inbox;
}

export function useOptionalUnreadMessages() { return useContext(Context); }
