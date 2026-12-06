import rawManifest from '../../../../art-pack/assets-manifest.json';
import { assetUrl } from './assetUrl';

type ParallaxLayerName = 'far' | 'mid' | 'near';

interface ManifestIsmArt {
  id: string;
  name: string;
  world: 'sky' | 'sea';
  emblem: string;
  emblemHero: string;
  wallpapers: {
    desktop: string;
    mobile: string;
  };
  parallax: {
    layers: ParallaxLayerName[];
    desktop: Partial<Record<ParallaxLayerName, string>>;
    mobile: Partial<Record<ParallaxLayerName, string>>;
    note?: string;
  };
}

interface ManifestPortraitFallback {
  slug: string;
  name: string;
  ism: string;
  reason: 'living' | 'pending-deceased';
  mode: 'emblem-initial';
  initial: string;
}

interface ArtPackManifest {
  version: string;
  style: string;
  logo: {
    full: string;
    mark: string;
    markHero: string;
  };
  ui: {
    cornerFlourish: string;
    dividerStar: string;
    quoteMark: string;
    astrolabeRing: string;
    portraitFrame: string;
    cardFallbackBg: string;
  };
  brand: {
    favicon: string;
    appleTouchIcon: string;
    icon512: string;
    ogCoverWebp: string;
    ogCoverPng: string;
  };
  isms: ManifestIsmArt[];
  portraits: Record<string, string>;
  portraitFallbacks: ManifestPortraitFallback[];
}

const manifest = rawManifest as unknown as ArtPackManifest;

function artUrl(relPath: string): string {
  return assetUrl(`/art-pack/${relPath}`);
}

/**
 * 4 canonical slug aliases bridging content/isms/*.json figure slugs
 * to art-pack/assets-manifest.json portrait keys (all file paths still read exclusively from manifest).
 */
const PORTRAIT_KEY_ALIAS: Record<string, string> = {
  'bf-skinner': 'skinner',
  'friedrich-nietzsche': 'nietzsche',
  'sigmund-freud': 'freud',
  'zeno-of-citium': 'zeno',
};

export const ART_PACK_VERSION = manifest.version;
export const ART_PACK_STYLE = manifest.style;

export function getLogoAssets() {
  return {
    full: artUrl(manifest.logo.full),
    mark: artUrl(manifest.logo.mark),
    markHero: artUrl(manifest.logo.markHero),
  };
}

export function getUiDecorAssets() {
  return {
    cornerFlourish: artUrl(manifest.ui.cornerFlourish),
    dividerStar: artUrl(manifest.ui.dividerStar),
    quoteMark: artUrl(manifest.ui.quoteMark),
    astrolabeRing: artUrl(manifest.ui.astrolabeRing),
    portraitFrame: artUrl(manifest.ui.portraitFrame),
    cardFallbackBg: artUrl(manifest.ui.cardFallbackBg),
  };
}

export function getBrandAssets() {
  return {
    favicon: artUrl(manifest.brand.favicon),
    appleTouchIcon: artUrl(manifest.brand.appleTouchIcon),
    icon512: artUrl(manifest.brand.icon512),
    ogCoverWebp: artUrl(manifest.brand.ogCoverWebp),
    ogCoverPng: artUrl(manifest.brand.ogCoverPng),
  };
}

export interface ResolvedIsmArt {
  id: string;
  name: string;
  world: 'sky' | 'sea';
  emblemUrl: string;
  emblemHeroUrl: string;
  desktopWallpaperUrl: string;
  mobileWallpaperUrl: string;
  parallaxLayers: Array<{
    layer: ParallaxLayerName;
    desktopUrl: string;
    mobileUrl: string;
  }>;
}

const ismArtById = new Map<string, ResolvedIsmArt>(
  manifest.isms.map((entry) => [
    entry.id,
    {
      id: entry.id,
      name: entry.name,
      world: entry.world,
      emblemUrl: artUrl(entry.emblem),
      emblemHeroUrl: artUrl(entry.emblemHero),
      desktopWallpaperUrl: artUrl(entry.wallpapers.desktop),
      mobileWallpaperUrl: artUrl(entry.wallpapers.mobile),
      parallaxLayers: entry.parallax.layers
        .map((layer) => {
          const d = entry.parallax.desktop[layer];
          const m = entry.parallax.mobile[layer];
          if (!d || !m) return null;
          return {
            layer,
            desktopUrl: artUrl(d),
            mobileUrl: artUrl(m),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    },
  ]),
);

export function getIsmArt(ismId: string): ResolvedIsmArt | null {
  return ismArtById.get(ismId) ?? null;
}

export function getEmblemUrl(ismId: string, widthPx: number): string | null {
  const art = ismArtById.get(ismId);
  if (!art) return null;
  // Project Book §6.1: >= 160px uses -hero.svg fine-line version; < 160px uses standard emblem
  return widthPx >= 160 ? art.emblemHeroUrl : art.emblemUrl;
}

export type ResolvedPortrait =
  | {
      kind: 'portrait';
      key: string;
      url: string;
      frameUrl: string;
    }
  | {
      kind: 'fallback';
      slug: string;
      initial: string;
      reason: 'living' | 'pending-deceased' | 'unknown';
      fallbackBgUrl: string;
      frameUrl: string;
      emblemUrl: string | null;
    };

const fallbackBySlug = new Map(manifest.portraitFallbacks.map((fb) => [fb.slug, fb]));

export function resolveFigurePortrait(slug: string, ismId: string, displayName: string): ResolvedPortrait {
  const ui = getUiDecorAssets();
  const canonicalKey = PORTRAIT_KEY_ALIAS[slug] ?? slug;
  const relPath = manifest.portraits[canonicalKey];
  if (relPath) {
    return {
      kind: 'portrait',
      key: canonicalKey,
      url: artUrl(relPath),
      frameUrl: ui.portraitFrame,
    };
  }

  const fb = fallbackBySlug.get(slug);
  const ismArt = ismArtById.get(fb?.ism ?? ismId);
  return {
    kind: 'fallback',
    slug,
    initial: fb?.initial ?? displayName.trim().slice(0, 1).toUpperCase(),
    reason: fb?.reason ?? 'unknown',
    fallbackBgUrl: ui.cardFallbackBg,
    frameUrl: ui.portraitFrame,
    emblemUrl: ismArt?.emblemHeroUrl ?? ismArt?.emblemUrl ?? null,
  };
}

export function getPortraitManifestStats() {
  return {
    portraitFileCount: Object.keys(manifest.portraits).length,
    fallbackCount: manifest.portraitFallbacks.length,
    ismCount: manifest.isms.length,
  };
}
