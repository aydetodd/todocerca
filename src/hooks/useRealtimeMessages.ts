import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { stopAlertLoop } from '@/lib/sounds';
import { readableMessage, secureOutgoingMessage } from '@/lib/secureMessaging';
import { ENCRYPTED_MESSAGE_PREFIX } from '@/lib/messagingCrypto';
import type { Database } from '@/integrations/supabase/types';
export interface Message {
  id: string; sender_id: string; receiver_id: string | null; message: string;
  is_panic: boolean; is_read: boolean; created_at: string; read_at?: string | null;
  encrypted?: boolean;
  readable?: boolean;
  sender?: { apodo: string | null };
}
export const useRealtimeMessages = (receiverId?: string) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [pages, setPages] = useState(1);
  const [hasOlder, setHasOlder] = useState(false);
  const [sendError, setSendError] = useState('');
  useEffect(() => { setPages(1); setSendError(''); }, [receiverId]);
  const { toast } = useToast();
  useEffect(() => {
    setMessages([]);
    setLoading(!!receiverId);
    if (!receiverId) return;
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let revision = 0;
    async function load(userId: string) {
      const current = ++revision;
      const data: Database['public']['Tables']['messages']['Row'][] = [];
      for (let page = 0; page < pages; page++) {
        let query = supabase.from('messages').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * 200, page * 200 + 199);
        if (receiverId) query = query.or(`and(sender_id.eq.${userId},receiver_id.eq.${receiverId}),and(sender_id.eq.${receiverId},receiver_id.eq.${userId})`);
        const result = await query;
        if (result.error) { if (active) { toast({ title: 'No se cargaron los mensajes', variant: 'destructive' }); setLoading(false); } return; }
        data.push(...(result.data ?? []));
        if ((result.data?.length ?? 0) < 200) break;
      }
      const ids = [...new Set((data ?? []).map(m => m.sender_id))];
      const profiles = ids.length ? (await supabase.from('profiles').select('user_id,apodo').in('user_id', ids)).data : [];
      const result = await Promise.all(data.reverse().map(async m => {
        const message = await readableMessage(m.message, m.sender_id, m.receiver_id, userId);
        return { ...m, message, encrypted: m.message.startsWith(ENCRYPTED_MESSAGE_PREFIX), readable: message !== 'Mensaje cifrado no disponible en este dispositivo.', sender: profiles?.find(p => p.user_id === m.sender_id) };
      }));
      if (active && current === revision) { setMessages(result as Message[]); setHasOlder(data.length === pages * 200); setLoading(false); }
    }
    async function setup() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) { setMessages([]); setLoading(false); return; }
      channel = supabase.channel(`thread-${crypto.randomUUID()}`).on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, () => void load(user.id)).on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_members', filter: `user_id=eq.${user.id}` }, () => void load(user.id)).subscribe(status => { if (status === 'SUBSCRIBED') void load(user.id); });
      await load(user.id);
    }
    void setup();
    return () => { active = false; if (channel) void supabase.removeChannel(channel); };
  }, [receiverId, pages, toast]);
  const sendMessage = async (text: string, target?: string, isPanic = false): Promise<boolean> => {
    setSendError('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !target) throw new Error('Selecciona un destinatario e inicia sesión.');
      const message = await secureOutgoingMessage(text, user.id, target);
      const { data, error } = await supabase.from('messages').insert({ sender_id: user.id, receiver_id: target, message, is_panic: isPanic }).select('*').single();
      if (error) throw error;
      setMessages(current => current.some(item => item.id === data.id) ? current : [...current, { ...data, message: text, encrypted: message.startsWith(ENCRYPTED_MESSAGE_PREFIX), readable: true }]);
      return true;
    } catch (error) {
      const description = error instanceof Error ? error.message : 'Intenta de nuevo.';
      setSendError(description);
      toast({ title: 'No se envió el mensaje', description, variant: 'destructive' });
      return false;
    }
  };
  return { messages, loading, sendMessage, sendError, stopAlarm: stopAlertLoop, hasOlder, loadOlder: () => setPages(value => value + 1) };
};
