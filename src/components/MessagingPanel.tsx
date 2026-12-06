import React, { useState, useEffect, useRef } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { X, Send, ShieldCheck, Lock } from 'lucide-react';
import { useRealtimeMessages } from '@/hooks/useRealtimeMessages';
import { ScrollArea } from './ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { trackMessaging } from '@/lib/analytics';
import { QRCodeSVG } from 'qrcode.react';

const SYSTEM_USER_ID = '00000000-0000-0000-0000-000000000001';

interface MessagingPanelProps {
  isOpen: boolean;
  onClose: () => void;
  receiverId?: string;
  receiverName?: string;
  initialMessage?: string;
}

export const MessagingPanel = ({ isOpen, onClose, receiverId, receiverName, initialMessage = '' }: MessagingPanelProps) => {
  const [message, setMessage] = useState(initialMessage);
  const [sending, setSending] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const { messages, loading, sendMessage, sendError, hasOlder, loadOlder } = useRealtimeMessages(receiverId);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      trackMessaging('opened');
    }
  }, [isOpen]);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id || null);
    });
  }, []);

  // Mark messages as read when panel is open — runs on open AND whenever new messages arrive
  useEffect(() => {
    if (!isOpen || !receiverId || !currentUserId) return;

    // Find unread messages from the other user currently in the list
    const unreadIds = messages
      .filter(m => m.sender_id === receiverId && m.receiver_id === currentUserId && !m.is_read && m.readable !== false)
      .map(m => m.id);

    if (unreadIds.length === 0) return;

    supabase
      .from('messages')
      .update({ is_read: true })
      .in('id', unreadIds)
      .then(({ error }) => {
        if (error) console.error('Error marking messages as read:', error);
      });
  }, [isOpen, receiverId, currentUserId, messages]);

  useEffect(() => {
    // Auto-scroll al final cuando hay nuevos mensajes
    setTimeout(() => {
      if (scrollRef.current) {
        const viewport = scrollRef.current.querySelector('[data-radix-scroll-area-viewport]');
        if (viewport) {
          viewport.scrollTop = viewport.scrollHeight;
        }
      }
    }, 100);
  }, [messages]);

  const handleSend = async () => {
    if (!message.trim()) return;
    
    trackMessaging('sent');
    
    if (sending) return;
    setSending(true);
    try { if (await sendMessage(message, receiverId)) setMessage(''); }
    finally { setSending(false); }
  };


  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-background z-[9999] flex flex-col overflow-x-hidden items-center"
      style={{
        height: '100dvh',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Header */}
      <div className={`w-full max-w-[640px] flex items-center justify-between p-4 border-b shrink-0 ${
        receiverId === SYSTEM_USER_ID 
          ? 'bg-green-600 text-white' 
          : 'bg-primary text-primary-foreground'
      }`}>
        <div className="flex items-center gap-2 min-w-0">
          {receiverId === SYSTEM_USER_ID && (
            <ShieldCheck className="h-5 w-5 shrink-0" />
          )}
          <h3 className="font-bold truncate">
            {receiverId === SYSTEM_USER_ID 
              ? 'TodoCerca — Canal Oficial' 
              : receiverName ? `Chat con ${receiverName}` : 'Mensajes'}
          </h3>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onClose}
          className={`shrink-0 ${
            receiverId === SYSTEM_USER_ID 
              ? 'text-white hover:bg-green-700' 
              : 'text-primary-foreground hover:bg-primary/90'
          }`}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Messages */}
      <ScrollArea className="w-full max-w-[640px] flex-1 px-4 py-4" ref={scrollRef}>
        <div className="pb-4">
          {hasOlder && <Button variant="outline" className="w-full mb-4" disabled={loading} onClick={loadOlder}>Mensajes anteriores</Button>}
          {loading ? (
            <p className="text-sm text-muted-foreground text-center mt-8">
              Cargando mensajes…
            </p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center mt-8">
              No hay mensajes aún.
            </p>
          ) : (
            messages.map((msg, index) => {
              const isOwn = msg.sender_id === currentUserId;
              const isSystemMsg = msg.sender_id === SYSTEM_USER_ID;
              const msgDate = new Date(msg.created_at);
              const prevMsg = index > 0 ? messages[index - 1] : null;
              const prevDate = prevMsg ? new Date(prevMsg.created_at) : null;
              const showDateSeparator = !prevDate || msgDate.toDateString() !== prevDate.toDateString();

              return (
                <div key={msg.id}>
                  {showDateSeparator && (
                    <div className="flex items-center gap-3 my-4">
                      <div className="flex-1 h-px bg-border" />
                      <span className="text-xs text-muted-foreground font-medium px-2">
                        {msgDate.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      </span>
                      <div className="flex-1 h-px bg-border" />
                    </div>
                  )}
                  <div className={`mb-4 ${isOwn ? 'text-right' : 'text-left'}`}>
                  {!isOwn && (
                    <p className={`text-xs mb-1 flex items-center gap-1 ${
                      isSystemMsg ? 'text-green-600 dark:text-green-400 font-medium' : 'text-muted-foreground'
                    }`}>
                      {isSystemMsg && <ShieldCheck className="h-3 w-3" />}
                      {isSystemMsg ? 'TodoCerca' : (msg.sender?.apodo || 'Usuario')}
                    </p>
                  )}
                  <div
                    className={`
                    inline-block p-3 rounded-lg max-w-[85%]
                    ${isOwn 
                      ? 'bg-primary text-primary-foreground' 
                      : isSystemMsg 
                        ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-900 dark:text-green-100' 
                        : 'bg-muted'
                    }
                  `}
                  >
                    {(() => {
                      const isQrTicket = msg.message.startsWith('🚌 QR Boleto Digital');
                      if (isQrTicket) {
                        const tokenMatch = msg.message.match(/Token:\s*([0-9a-f-]{36})/i);
                        const codeMatch = msg.message.match(/Código:\s*(\w+)/);
                        const token = tokenMatch?.[1];
                        const code = codeMatch?.[1];
                        return (
                          <div className="text-center space-y-2">
                            <p className="text-sm font-semibold">🚌 QR Boleto Digital - Transporte Urbano Hermosillo</p>
                            {token && (
                              <div className="bg-white p-3 rounded-xl inline-block">
                                <QRCodeSVG value={token} size={160} level="H" includeMargin />
                              </div>
                            )}
                            {code && <p className="text-lg font-mono font-bold">#{code}</p>}
                            <p className="text-xs opacity-80">Válido por 24 horas</p>
                            <p className="text-xs">Muestra este QR al chofer para pagar tu pasaje.</p>
                          </div>
                        );
                      }
                      return (
                        <span className="text-sm break-words whitespace-pre-wrap">
                          {msg.message.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
                            /^https?:\/\//.test(part) ? (
                              <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="underline font-semibold break-all">{part}</a>
                            ) : part
                          )}
                        </span>
                      );
                    })()}
                  </div>
                  <p className={`text-xs mt-1 ${
                    isOwn 
                      ? (msg.is_read ? 'text-green-500' : 'text-red-500')
                      : 'text-muted-foreground'
                  }`}>
                    {msgDate.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Hermosillo' })}
                    {isOwn && <span className="ml-2">{msg.is_read ? 'Leído' : 'Enviado'}</span>}
                    {msg.encrypted && <Lock className="inline ml-2 h-3 w-3" aria-label="Mensaje cifrado" />}
                  </p>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>

      {/* Input */}
      <div
        className="w-full max-w-[640px] p-4 border-t shrink-0 bg-background"
        style={{
          paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 1rem))',
        }}
      >
        {sendError && <p role="alert" className="mb-3 text-sm text-destructive">{sendError}</p>}
        <div className="flex gap-3 items-center">
          <Input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Escribe un mensaje..."
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
            className="flex-1 min-w-0"
          />
          <Button disabled={sending || !message.trim()} aria-label="Enviar mensaje" onClick={handleSend} size="icon" className="bg-primary hover:bg-primary/90 shrink-0 w-10 h-10">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
