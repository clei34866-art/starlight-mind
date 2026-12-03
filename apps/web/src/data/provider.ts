import type { DataProvider } from '@starlight/schema';
import { HttpBffProvider } from './httpProvider';
import { StaticJsonProvider } from './staticProvider';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;
const useBff = import.meta.env.VITE_DATA_SOURCE === 'bff' || Boolean(apiBaseUrl);

export const dataSourceMode: 'bff' | 'static' = useBff ? 'bff' : 'static';

export const dataProvider: DataProvider = useBff
  ? new HttpBffProvider(apiBaseUrl ?? '')
  : new StaticJsonProvider();
