import { supabase } from '@/integrations/supabase/client';
import { decryptMessage, encryptMessage, generateMessagingKey, ENCRYPTED_MESSAGE_PREFIX } from './messagingCrypto';
type DeviceKey = { id: string; privateKey: CryptoKey; publicKey: CryptoKey; registered?: boolean };
const pending = new Map<string, Promise<DeviceKey>>();
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('todocerca-messaging-keys', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('keys');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function storedKey(userId: string, value?: DeviceKey): Promise<DeviceKey | undefined> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('keys', value ? 'readwrite' : 'readonly');
      const request = value ? tx.objectStore('keys').put(value, userId) : tx.objectStore('keys').get(userId);
      tx.oncomplete = () => resolve(value ?? request.result);
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}
export function initializeMessagingKeys(userId: string): Promise<DeviceKey> {
  const existing = pending.get(userId);
  if (existing) return existing;
  const task = (async () => {
    let key = await storedKey(userId);
    if (!key) { const pair = await generateMessagingKey(); key = { id: crypto.randomUUID(), ...pair }; await storedKey(userId, key); }
    if (!key.registered) {
      const publicKey = await crypto.subtle.exportKey('jwk', key.publicKey);
      const { error } = await supabase.from('messaging_device_keys').upsert({ id: key.id, user_id: userId, public_key: JSON.parse(JSON.stringify(publicKey)) }, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
      key = { ...key, registered: true }; await storedKey(userId, key);
    }
    return key;
  })();
  pending.set(userId, task);
  task.catch(() => pending.delete(userId));
  return task;
}
export async function secureOutgoingMessage(text: string, senderId: string, receiverId: string) {
  // System support is server-operated, not a private peer conversation.
  if (receiverId === '00000000-0000-0000-0000-000000000001') return text;
  await initializeMessagingKeys(senderId);
  const { data, error } = await supabase.from('messaging_device_keys').select('id,user_id,public_key').in('user_id', [senderId, receiverId]);
  if (error) throw error;
  if (!data?.some(k => k.user_id === receiverId)) throw new Error('Para proteger tu mensaje, el destinatario debe abrir TodoCerca una sola vez. Después podrás escribirle aunque tenga la aplicación cerrada.');
  return encryptMessage(text, data.map(k => ({ id: k.id, publicKey: k.public_key as JsonWebKey })), `${senderId}:${receiverId}`);
}
export async function readableMessage(value: string, senderId: string, receiverId: string | null, userId: string) {
  if (!value.startsWith(ENCRYPTED_MESSAGE_PREFIX)) return value;
  try { const key = await initializeMessagingKeys(userId); return await decryptMessage(value, key.id, key.privateKey, `${senderId}:${receiverId}`); }
  catch { return 'Mensaje cifrado no disponible en este dispositivo.'; }
}