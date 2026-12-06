import { Bell } from 'lucide-react';
import { useOptionalUnreadMessages } from '@/hooks/useUnreadMessages';
import { Button } from './ui/button';
export function NotificationBell() {
  const inbox = useOptionalUnreadMessages();
  if (!inbox?.currentUserId) return null;
  const { unreadCount } = inbox;
  return <Button asChild variant="ghost" size="icon" className="relative shrink-0 h-8 w-8 sm:h-10 sm:w-10" title="Bandeja de entrada"><a href="/mensajes" aria-label={`Mensajes: ${unreadCount} sin leer`}>
    <Bell className="h-4 w-4 sm:h-5 sm:w-5" />
    {unreadCount > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-destructive text-destructive-foreground text-xs font-bold flex items-center justify-center">{unreadCount > 99 ? '99+' : unreadCount}</span>}
  </a></Button>;
}