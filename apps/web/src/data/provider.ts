import type { DataProvider, IsmData } from '@starlight/schema';
import { HttpBffProvider } from './httpProvider';
import { StaticJsonProvider } from './staticProvider';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
const useBff = import.meta.env.VITE_DATA_SOURCE === 'bff' || Boolean(apiBaseUrl);

export const dataSourceMode: 'bff' | 'static' = useBff ? 'bff' : 'static';

export const dataProvider: DataProvider = useBff
  ? new HttpBffProvider(apiBaseUrl ?? '')
  : new StaticJsonProvider();

const ismMemoryCache = new Map<string, IsmData>();

export function getCachedIsm(ismId: string): IsmData | null {
  return ismMemoryCache.get(ismId) ?? null;
}

export async function loadIsmCached(ismId: string): Promise<IsmData> {
  const cached = ismMemoryCache.get(ismId);
  if (cached) return cached;
  const data = await dataProvider.getIsm(ismId);
  ismMemoryCache.set(ismId, data);
  return data;
}

export function preloadGraphChunk(): Promise<unknown> {
  return import('../pages/GraphPage');
}
