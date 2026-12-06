export type ExperimentId = 'pavlov' | 'milgram' | 'hawthorne';

export interface ExperimentCommonProps {
  webglAvailable: boolean;
  onWebGLUnavailable: () => void;
  onNavigateNode: (path: string) => void;
}
