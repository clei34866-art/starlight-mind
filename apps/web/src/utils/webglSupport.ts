export interface WebGLCapability {
  supported: boolean;
  reducedMotion: boolean;
  reason: 'ok' | 'reduced_motion' | 'no_webgl';
}

export function hasWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('experimental-webgl');
    if (!gl) return false;
    const ext = (gl as WebGLRenderingContext).getExtension?.('WEBGL_lose_context');
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function detectWebGLCapability(): WebGLCapability {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, reducedMotion: false, reason: 'no_webgl' };
  }

  const reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  if (reducedMotion) {
    return { supported: false, reducedMotion: true, reason: 'reduced_motion' };
  }

  return hasWebGLSupport()
    ? { supported: true, reducedMotion: false, reason: 'ok' }
    : { supported: false, reducedMotion: false, reason: 'no_webgl' };
}
