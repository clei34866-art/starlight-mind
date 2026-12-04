export interface BurstSeedPoint {
  x: number;
  y: number;
}

interface BurstPayload {
  ismId: string;
  timestamp: number;
  originX: number;
  originY: number;
  points: BurstSeedPoint[];
}

let pendingBurst: BurstPayload | null = null;

export function recordHeroBurst(payload: BurstPayload) {
  pendingBurst = payload;
}

export function consumeHeroBurst(ismId: string): BurstPayload | null {
  if (!pendingBurst) return null;
  const age = performance.now() - pendingBurst.timestamp;
  if (pendingBurst.ismId !== ismId || age > 3000) {
    pendingBurst = null;
    return null;
  }
  const out = pendingBurst;
  pendingBurst = null;
  return out;
}
