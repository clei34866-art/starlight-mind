import { getUiDecorAssets } from '../../utils/artPack';

interface AstrolabeRingProps {
  size?: number;
  className?: string;
  opacity?: number;
}

/**
 * Art-Pack v1.5.1 星象仪刻度环底纹（ui/astrolabe-ring.svg + .astrolabe-ambient）
 */
export function AstrolabeRing({
  size = 420,
  className = '',
  opacity = 0.22,
}: AstrolabeRingProps) {
  const { astrolabeRing } = getUiDecorAssets();

  return (
    <img
      src={astrolabeRing}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      draggable={false}
      className={`astrolabe-ambient pointer-events-none select-none ${className}`}
      style={{ width: size, height: size, opacity }}
    />
  );
}
