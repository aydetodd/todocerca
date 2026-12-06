import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { type InternalDraft } from '@/lib/internalCompose';
import { initializeMessagingKeys } from '@/lib/secureMessaging';
import { MessagingPanel } from './MessagingPanel';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { PhoneInput } from './ui/phone-input';
import { Button } from './ui/button';
import { useToast } from '@/hooks/use-toast';
export function InternalComposeHost() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [draft, setDraft] = useState<InternalDraft | null>(null);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user) return;
    void initializeMessagingKeys(user.id).catch(() => {});
    const sync = () => { if (document.visibilityState === 'visible') void supabase.rpc('attendance_refresh_notices'); };
    sync();
    const interval = window.setInterval(sync, 60000);
    document.addEventListener('visibilitychange', sync);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', sync); };
  }, [user?.id]);
  useEffect(() => {
    const receive = (event: Event) => {
      if (!user) { toast({ title: 'Inicia sesión para enviar mensajes.' }); return; }
      const next = (event as CustomEvent<InternalDraft>).detail;
      setPhone(next.phone ?? ''); setDraft(next);
    };
    window.addEventListener('todocerca:compose', receive);
    return () => window.removeEventListener('todocerca:compose', receive);
  }, [user?.id, toast]);
  async function findRecipient() {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc('find_user_by_phone', { phone_param: phone });
      if (error) throw error;
      const recipient = data?.[0];
      if (!recipient) throw new Error('Este teléfono aún no tiene cuenta en TodoCerca.');
      setDraft(current => current ? { ...current, receiverId: recipient.user_id } : null);
    } catch (error) { toast({ title: 'No se abrió el chat', description: error instanceof Error ? error.message : 'Intenta de nuevo.', variant: 'destructive' }); }
    finally { setBusy(false); }
  }
  return <>
    <Dialog open={!!draft && !draft.receiverId} onOpenChange={open => { if (!open) setDraft(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Enviar en TodoCerca</DialogTitle></DialogHeader>
        <PhoneInput label="Teléfono del destinatario" value={phone} onChange={setPhone} />
        <Button disabled={busy || phone.replace(/\D/g, '').length < 10} onClick={() => void findRecipient()}>{busy ? 'Buscando…' : 'Abrir conversación'}</Button>
      </DialogContent>
    </Dialog>
    {draft?.receiverId && <MessagingPanel isOpen onClose={() => setDraft(null)} receiverId={draft.receiverId} initialMessage={draft.message} />}
  </>;
}