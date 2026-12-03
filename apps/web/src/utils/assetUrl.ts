/**
 * Resolves root-relative public asset URLs (e.g. `/media/wallpapers/...`, `/data/...`)
 * against Vite's configured `BASE_URL` so subpath deployments such as GitHub Pages
 * (`/starlight-mind/`) work transparently.
 */
export function assetUrl(path: string): string {
  if (!path || /^https?:\/\//i.test(path) || path.startsWith('data:')) {
    return path;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const normalizedPath = path.startsWith('/') ? path.slice(1) : path;
  return `${normalizedBase}${normalizedPath}`;
}
