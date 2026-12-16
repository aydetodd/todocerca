export interface TripGeofenceTickInput {
  unidadId: string;
  lat: number;
  lng: number;
}

export interface TripGeofenceClient {
  auth: {
    getSession(): Promise<{
      data: { session: { access_token: string } | null };
      error: unknown;
    }>;
  };
  functions: {
    invoke(
      name: string,
      options: {
        body: { unidad_id: string; lat: number; lng: number };
        headers: { Authorization: string };
      },
    ): Promise<unknown>;
  };
}

/**
 * Envía la sesión explícitamente: sin ella, Functions usaría la llave pública
 * y el servidor rechazaría correctamente la llamada como anónima.
 */
export async function sendTripGeofenceTick(
  client: TripGeofenceClient,
  input: TripGeofenceTickInput,
): Promise<void> {
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.access_token) return;

  await client.functions.invoke("trip-geofence-tick", {
    body: { unidad_id: input.unidadId, lat: input.lat, lng: input.lng },
    headers: { Authorization: `Bearer ${data.session.access_token}` },
  });
}
