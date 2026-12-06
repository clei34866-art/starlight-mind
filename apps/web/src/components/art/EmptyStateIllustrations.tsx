interface IllustrationProps {
  className?: string;
}

/**
 * 铜版细线空状态插画 1：漂流瓶（项目书 §7 G 组）
 * 用于搜索空结果、无收藏态与深海信息信笺
 */
export function DriftBottleIllustration({ className = 'h-28 w-36' }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="90" cy="70" r="56" stroke="#D9A441" strokeWidth="0.7" opacity="0.22" strokeDasharray="3 5" />
      {/* Gentle waves */}
      <path d="M22 104 Q44 96 66 104 T110 104 T158 104" stroke="#E8C47A" strokeWidth="1" opacity="0.55" />
      <path d="M36 116 Q58 110 80 116 T124 116 T146 116" stroke="#9A7432" strokeWidth="0.8" opacity="0.55" />
      {/* Tilted glass bottle */}
      <g transform="rotate(-24 90 74)">
        <rect x="74" y="42" width="32" height="58" rx="8" stroke="#E8C47A" strokeWidth="1.25" />
        <path d="M82 42 V28 H98 V42" stroke="#E8C47A" strokeWidth="1.2" />
        <rect x="83" y="21" width="14" height="7" rx="1.5" stroke="#D9A441" strokeWidth="1.1" fill="#9A7432" fillOpacity="0.35" />
        {/* Rolled parchment + engraving hatch */}
        <rect x="81" y="56" width="18" height="32" rx="2" stroke="#D9A441" strokeWidth="0.9" fill="#D9A441" fillOpacity="0.09" />
        <path d="M84 64 H95 M84 70 H93 M84 76 H95" stroke="#E8C47A" strokeWidth="0.75" opacity="0.75" />
      </g>
      {/* Distant 4-point star */}
      <path d="M138 28 L140 34 L146 36 L140 38 L138 44 L136 38 L130 36 L136 34 Z" fill="#F2DCA8" />
    </svg>
  );
}

/**
 * 铜版细线空状态插画 2：掉落的星（项目书 §7 G 组）
 * 用于「我的星座」尚未点亮首星状态
 */
export function FallenStarIllustration({ className = 'h-24 w-32' }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* Orbital arc + falling trajectory */}
      <path d="M26 30 Q92 48 118 96" stroke="#D9A441" strokeWidth="0.9" strokeDasharray="3 4" opacity="0.7" />
      <path d="M36 42 Q88 58 110 92" stroke="#9A7432" strokeWidth="0.6" opacity="0.55" />
      {/* Ripples below fallen star */}
      <ellipse cx="118" cy="108" rx="34" ry="8" stroke="#D9A441" strokeWidth="0.85" opacity="0.48" />
      <ellipse cx="118" cy="108" rx="18" ry="4" stroke="#E8C47A" strokeWidth="0.9" opacity="0.75" />
      {/* Crisp four-point star */}
      <path
        d="M118 76 L122.5 91.5 L138 96 L122.5 100.5 L118 116 L113.5 100.5 L98 96 L113.5 91.5 Z"
        stroke="#F2DCA8"
        strokeWidth="1.1"
        fill="#D9A441"
        fillOpacity="0.22"
      />
      <circle cx="48" cy="28" r="1.8" fill="#E8C47A" opacity="0.75" />
      <circle cx="148" cy="40" r="1.4" fill="#E8C47A" opacity="0.6" />
    </svg>
  );
}

/**
 * 铜版细线 404 插画 3：潜水员剪影（项目书 §7 G 组）
 * 不写实、不卡通，采用深潜古铜金轮廓剪影 + 自上而下探照光束
 */
export function DiverSilhouetteIllustration({ className = 'h-32 w-40' }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {/* Light beam from surface */}
      <polygon points="74,6 108,6 138,132 42,132" fill="#D9A441" fillOpacity="0.06" />
      <path d="M22 14 Q90 20 158 14" stroke="#9A7432" strokeWidth="0.9" opacity="0.65" />
      {/* Astrolabe compass ticks */}
      <circle cx="90" cy="72" r="54" stroke="#D9A441" strokeWidth="0.75" strokeDasharray="2 6" opacity="0.35" />
      {/* Vintage diving helmet & silhouette */}
      <g>
        <circle cx="90" cy="54" r="14" fill="#070B1A" stroke="#E8C47A" strokeWidth="1.25" />
        <circle cx="90" cy="54" r="6.5" stroke="#D9A441" strokeWidth="1" />
        <path d="M84 54 H96 M90 47.5 V60.5" stroke="#9A7432" strokeWidth="0.75" />
        <path
          d="M73 74 C76 68 82 67 90 67 C98 67 104 68 107 74 L112 104 L100 106 L97 92 L90 92 L83 92 L80 106 L68 104 Z"
          fill="#070B1A"
          stroke="#E8C47A"
          strokeWidth="1.2"
        />
        {/* Rising copperplate bubbles */}
        <circle cx="110" cy="38" r="3" stroke="#E8C47A" strokeWidth="0.9" />
        <circle cx="116" cy="26" r="2" stroke="#E8C47A" strokeWidth="0.85" />
        <circle cx="106" cy="19" r="1.4" stroke="#F2DCA8" strokeWidth="0.8" />
      </g>
    </svg>
  );
}
