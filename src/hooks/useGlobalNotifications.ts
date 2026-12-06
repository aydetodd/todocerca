import { useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { playOrderSound, playAppointmentSound, playHailSound, playMessageSound, startTaxiAlertLoop, stopAlertLoop, unlockNotificationAudio } from '@/lib/sounds';
import { useToast } from '@/hooks/use-toast';
import { syncExistingPushSubscription } from '@/lib/webPush';

/**
 * Hook global para notificaciones de:
 * - Pedidos/Apartados nuevos
 * - Citas nuevas  
 * - Solicitudes de taxi
 * - Mensajes internos
 * 
 * Suena en CUALQUIER página de la app, no solo en las páginas específicas
 */
export const useGlobalNotifications = () => {
  const { toast } = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  useEffect(() => {
    unlockNotificationAudio();

    let ordersChannel: ReturnType<typeof supabase.channel> | null = null;
    let appointmentsChannel: ReturnType<typeof supabase.channel> | null = null;
    let taxiChannel: ReturnType<typeof supabase.channel> | null = null;
    let messagesChannel: ReturnType<typeof supabase.channel> | null = null;
    let activeUserId: string | null = null;
    let stopped = false;
    let revision = 0;

    const cleanupChannels = () => {
      if (ordersChannel) { void supabase.removeChannel(ordersChannel); ordersChannel = null; }
      if (appointmentsChannel) { void supabase.removeChannel(appointmentsChannel); appointmentsChannel = null; }
      if (taxiChannel) {
        void supabase.removeChannel(taxiChannel);
        taxiChannel = null;
        stopAlertLoop();
      }
      if (messagesChannel) { void supabase.removeChannel(messagesChannel); messagesChannel = null; }
    };

    const setupNotifications = async () => {
      const currentRevision = ++revision;
      const { data: { user } } = await supabase.auth.getUser();
      if (stopped || currentRevision !== revision) return;

      if (!user) {
        activeUserId = null;
        cleanupChannels();
        return;
      }

      if (activeUserId === user.id && messagesChannel) {
        void syncExistingPushSubscription();
        return;
      }

      cleanupChannels();
      activeUserId = user.id;
      console.log('🔔 [GlobalNotifications] Iniciando para usuario:', user.id);
      void syncExistingPushSubscription();

      // Obtener proveedor_id si existe
      const { data: proveedor } = await supabase
        .from('proveedores')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (stopped || currentRevision !== revision) return;

      if (proveedor) {
        console.log('🔔 [GlobalNotifications] Usuario es proveedor:', proveedor.id);

        // =====================
        // 🛒 PEDIDOS/APARTADOS
        // =====================
        ordersChannel = supabase
          .channel(`global-orders-${crypto.randomUUID()}`)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'pedidos',
              filter: `proveedor_id=eq.${proveedor.id}`,
            },
            (payload) => {
              console.log('🛒 [GlobalNotifications] Nuevo pedido recibido:', payload);
              playOrderSound();
              toastRef.current({
                title: "🛒 ¡Nuevo Apartado!",
                description: `Pedido de ${payload.new.cliente_nombre}`,
                duration: 10000,
              });
            }
          )
          .subscribe((status) => {
            console.log('📡 [GlobalNotifications] Orders channel:', status);
          });

        // =====================
        // 📅 CITAS
        // =====================
        appointmentsChannel = supabase
          .channel(`global-appointments-${crypto.randomUUID()}`)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'citas',
              filter: `proveedor_id=eq.${proveedor.id}`,
            },
            (payload) => {
              console.log('📅 [GlobalNotifications] Nueva cita recibida:', payload);
              playAppointmentSound();
              toastRef.current({
                title: "📅 ¡Nueva Cita!",
                description: `Cita de ${payload.new.cliente_nombre}`,
                duration: 10000,
              });
            }
          )
          .subscribe((status) => {
            console.log('📡 [GlobalNotifications] Appointments channel:', status);
          });
      }

      // =====================
      // 🚕 TAXI (para conductores)
      // =====================
      const { data: profile } = await supabase
        .from('profiles')
        .select('provider_type')
        .eq('user_id', user.id)
        .maybeSingle();
      if (stopped || currentRevision !== revision) return;

      if (profile?.provider_type === 'taxi') {
        console.log('🚕 [GlobalNotifications] Usuario es conductor de taxi');
        
        taxiChannel = supabase
          .channel(`global-taxi-${crypto.randomUUID()}`)
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'taxi_requests',
              filter: `driver_id=eq.${user.id}`,
            },
            (payload) => {
              console.log('🚕 [GlobalNotifications] Nueva solicitud de taxi:', payload);
              startTaxiAlertLoop();
              toastRef.current({
                title: "🚕 ¡Solicitud de Viaje!",
                description: "Tienes una nueva solicitud de taxi",
                duration: 30000,
              });
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'taxi_requests',
              filter: `driver_id=eq.${user.id}`,
            },
            (payload) => {
              if (payload.new.status !== 'pending') {
                console.log('🚕 [GlobalNotifications] Taxi request actualizado, deteniendo alarma');
                stopAlertLoop();
              }
            }
          )
          .subscribe((status) => {
            console.log('📡 [GlobalNotifications] Taxi channel:', status);
          });
      }

      // =====================
      // 🖐️ PARADA VIRTUAL (mensajes globales)
      // =====================
      messagesChannel = supabase
        .channel(`global-messages-${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `receiver_id=eq.${user.id}`,
          },
          (payload) => {
            const msg = payload.new as any;
            const isHailMessage = msg.message?.includes('¡PARADA DE TAXI!');
            const isPanic = msg.is_panic === true;
            const isFromSystem = msg.sender_id === '00000000-0000-0000-0000-000000000001';
            const tag = `todocerca-msg-${msg.sender_id || 'system'}`;
            
            console.log('🔔 [GlobalNotifications] Mensaje recibido:', {
              isHail: isHailMessage,
              isPanic,
              isFromSystem,
              messageId: msg.id
            });

            if (isHailMessage) {
              console.log('🔊 [GlobalNotifications] ¡PARADA VIRTUAL detectada! Reproduciendo audio...');
              playHailSound();
              toastRef.current({
                title: "🖐️ ¡Parada virtual!",
                description: "Un usuario te está haciendo la parada. Detente para atender la solicitud.",
                variant: "destructive",
                duration: 15000,
              });

              if ('Notification' in window && Notification.permission === 'granted') {
                new Notification('🖐️ ¡PARADA VIRTUAL!', {
                  body: 'Un usuario te está haciendo la parada. Detente para atender la solicitud.',
                  icon: '/icon-192.png',
                  tag: 'taxi-hail',
                  requireInteraction: true
                });
              }
            } else if (!isPanic) {
              // Mensaje normal de chat interno — alerta con voz TTS
              console.log('💬 [GlobalNotifications] Mensaje normal recibido, reproduciendo alerta con voz');
              playMessageSound();
              toastRef.current({
                title: "💬 Nuevo mensaje",
                description: "Tienes un nuevo mensaje en TodoCerca",
                duration: 8000,
              });

              if (document.visibilityState === 'hidden' && 'Notification' in window && Notification.permission === 'granted') {
                if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
                  navigator.serviceWorker.controller.postMessage({
                    type: 'SHOW_NOTIFICATION',
                    title: '💬 Nuevo mensaje en TodoCerca',
                    body: 'Toca para abrir tus mensajes en TodoCerca.',
                    tag,
                    url: '/mensajes',
                  });
                } else {
                  new Notification('💬 Nuevo mensaje en TodoCerca', {
                    body: 'Toca para abrir tus mensajes en TodoCerca.',
                    icon: '/icon-192.png',
                    tag,
                    requireInteraction: true
                  });
                }
              }
            }
          }
        )
        .subscribe((status) => {
          console.log('📡 [GlobalNotifications] Messages/Hail channel:', status);
        });
    };

    void setupNotifications();
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      window.setTimeout(() => { if (!stopped) void setupNotifications(); }, 0);
    });

    return () => {
      console.log('🔔 [GlobalNotifications] Limpiando listeners...');
      stopped = true;
      listener.subscription.unsubscribe();
      cleanupChannels();
    };
  }, []);
};
