import { getUiDecorAssets } from '../../utils/artPack';

interface DividerProps {
  className?: string;
}

/**
 * Art-Pack v1.5.1 星象仪金线分隔符（ui/divider-star.svg）
 * 严格从 assets-manifest.json 读取路径，零手写文件名。
 */
export function Divider({ className = '' }: DividerProps) {
  const { dividerStar } = getUiDecorAssets();
  return (
    <div
      aria-hidden="true"
      className={`my-6 flex w-full items-center justify-center ${className}`}
    >
      <img
        src={dividerStar}
        alt=""
        className="h-3.5 w-full max-w-[460px] object-fill opacity-90 select-none"
        draggable={false}
      />
    </div>
  );
}
