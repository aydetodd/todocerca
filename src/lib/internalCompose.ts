import { communicationChannel } from './communicationPolicy';
export type InternalDraft = { message: string; phone?: string; receiverId?: string };
export function openInternalComposer(message = '', phone?: string, receiverId?: string) {
  if (communicationChannel('invitation') !== 'internal') throw new Error('Canal operativo no permitido.');
  window.dispatchEvent(new CustomEvent<InternalDraft>('todocerca:compose', { detail: { message, phone, receiverId } }));
}