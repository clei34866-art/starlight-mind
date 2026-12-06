import type { IsmData, WorldId } from '@starlight/schema';
import type { CopperplateWorld } from '../copperplate/copperplateShader';

export interface InstallationPartInfo {
  id: string;
  label: string;
  concept: string;
  explanation: string;
  nodeSlug: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
}

export interface TourStop {
  title: string;
  narration: string;
  partId: string;
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  durationSec: number;
}

export interface TeachingNote {
  title: string;
  body: string;
  nodeSlug?: string;
}

export interface InstallationCommonProps {
  ism: IsmData;
  world: WorldId;
  copperplateWorld: CopperplateWorld;
  webglAvailable: boolean;
  onWebGLUnavailable: () => void;
  onOpenNodeSlug: (slug: string) => void;
  onOpenExperiment: (expId: 'pavlov' | 'milgram' | 'hawthorne') => void;
}
