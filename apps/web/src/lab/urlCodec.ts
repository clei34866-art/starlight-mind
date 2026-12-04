import type { LabResult } from '../store/useUserStore';

export type SharedLabProfile = Pick<
  LabResult,
  | 'archetypeId'
  | 'archetypeTitle'
  | 'archetypeEnTitle'
  | 'archetypeTagline'
  | 'archetypePortrait'
  | 'tensionQuote'
  | 'topSkyIsmId'
  | 'topSeaIsmId'
  | 'scores'
  | 'position3D'
  | 'recommendedNodeIds'
>;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(token: string): Uint8Array {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function encodeLabSharePayload(result: SharedLabProfile): string {
  const payload: SharedLabProfile = {
    archetypeId: result.archetypeId,
    archetypeTitle: result.archetypeTitle,
    archetypeEnTitle: result.archetypeEnTitle,
    archetypeTagline: result.archetypeTagline,
    archetypePortrait: result.archetypePortrait,
    tensionQuote: result.tensionQuote,
    topSkyIsmId: result.topSkyIsmId,
    topSeaIsmId: result.topSeaIsmId,
    scores: result.scores,
    position3D: result.position3D,
    recommendedNodeIds: result.recommendedNodeIds,
  };
  const json = JSON.stringify(payload);
  return bytesToBase64Url(new TextEncoder().encode(json));
}

export function decodeLabSharePayload(token: string | null): SharedLabProfile | null {
  if (!token) return null;
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(token));
    const parsed = JSON.parse(json) as Partial<SharedLabProfile>;
    if (!parsed || typeof parsed.archetypeTitle !== 'string' || !parsed.scores) {
      return null;
    }
    return parsed as SharedLabProfile;
  } catch {
    return null;
  }
}

export function buildLabShareUrl(result: SharedLabProfile, param: 'r' | 'compare'): string {
  const token = encodeLabSharePayload(result);
  const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://clei34866-art.github.io';
  return `${origin}${basePath}/lab?${param}=${encodeURIComponent(token)}`;
}
