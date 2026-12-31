export type AttendanceReaderSession = { id: string; company: string; label: string; name: string; test_epoch: number; now?: string };
export type AttendanceReaderTransport = (operation: string, payload?: Record<string, unknown>, key?: string) => Promise<unknown>;

export async function readerRequest(body: Record<string, unknown>) {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/attendance-reader`, {
    method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY }, body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw readerFailure(result, response.status);
  return result;
}
export function readerFailure(result: { error?: string; code?: string }, status: number) {
  // Server/network failures are uncertain: the reader retries the same immutable operation key.
  return Object.assign(new Error(result.error ?? 'No se confirmó la operación.'), { code: status >= 500 ? undefined : result.code ?? 'READER_ERROR' });
}
export const readerCall: AttendanceReaderTransport = (operation, payload = {}, key) => readerRequest({ kind: 'call', operation, payload, ...(key ? { key } : {}) });
export function readerActivationError(code: string, password: string, confirmation: string) {
  if (!/^[a-f0-9]{64}$/.test(code.trim())) return 'Pega la invitación completa que te entregó tu empresa.';
  if (password.length < 8 || password.length > 128) return 'Usa una contraseña de 8 a 128 caracteres.';
  if (password !== confirmation) return 'Las contraseñas no coinciden.';
  return '';
}