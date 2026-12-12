export type MarketplaceLocation = {
  latitude: number;
  longitude: number;
  displayName: string;
};

export function parseNominatimBusinessLocation(value: unknown): MarketplaceLocation | null {
  if (!Array.isArray(value)) return null;
  const first = value[0] as { lat?: unknown; lon?: unknown; display_name?: unknown } | undefined;
  const latitude = Number(first?.lat);
  const longitude = Number(first?.lon);
  const displayName = String(first?.display_name ?? '').trim();
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  if (Math.abs(latitude) < 0.000001 || Math.abs(longitude) < 0.000001) return null;
  return { latitude, longitude, displayName };
}

export async function locateMarketplaceBusiness(address: string): Promise<MarketplaceLocation> {
  const query = address.trim();
  if (query.length < 5) throw new Error('Escribe una dirección más completa.');
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    const params = new URLSearchParams({ format: 'jsonv2', limit: '1', q: query, 'accept-language': 'es' });
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { signal: controller.signal });
    if (!response.ok) throw new Error('No se pudo consultar el mapa. Inténtalo de nuevo.');
    const location = parseNominatimBusinessLocation(await response.json());
    if (!location) throw new Error('No encontramos esa dirección. Agrega calle, número, municipio y estado.');
    return location;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('La búsqueda de dirección tardó demasiado. Inténtalo de nuevo.');
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}
