import type { ReactNode } from 'react';
import { UnreadMessagesProvider } from '@/hooks/useUnreadMessages';
import { InternalComposeHost } from '@/components/InternalComposeHost';
export default function AttendanceMessagingBoundary({ children }: { children: ReactNode }) {
  return <UnreadMessagesProvider><InternalComposeHost />{children}</UnreadMessagesProvider>;
}