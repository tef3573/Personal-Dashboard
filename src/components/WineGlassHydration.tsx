import React, { useEffect, useMemo, useRef, useState } from "react";

interface WineGlassHydrationProps {
  dateKey?: string;
  targetGlasses?: number;
  ozPerGlass?: number;
  onChange?: (glasses: number) => void;
}

const STORAGE_PREFIX = "mv_hydration_glasses_v1:";
const TRACED_GLASS_PATH = "M1026 4158 c-58 -190 -127 -511 -160 -738 -58 -404 -78 -881 -43 -1010 43 -160 110 -277 217 -380 79 -76 144 -117 260 -165 101 -42 152 -88 180 -162 19 -51 20 -78 20 -486 -1 -461 -2 -474 -51 -535 -46 -58 -89 -73 -368 -128 -200 -40 -268 -57 -278 -70 -33 -45 -58 -44 762 -44 820 0 795 -1 762 44 -10 13 -79 30 -279 70 -303 60 -339 74 -385 154 l-28 47 0 465 c0 458 0 466 22 505 34 63 82 102 178 143 50 21 110 51 135 67 190 120 314 315 350 548 23 153 -15 692 -75 1055 -27 162 -100 483 -141 620 l-25 82 -514 0 -514 0 -25 -82z m1008 -60 c97 -436 164 -1088 154 -1488 -4 -148 -7 -173 -31 -240 -87 -240 -292 -393 -568 -425 -121 -14 -328 63 -440 164 -74 66 -142 168 -176 261 -25 69 -27 89 -31 265 -9 411 57 1034 154 1468 l16 67 453 0 453 0 16 -72z";

interface ConfettiPiece {
  id: number;
  left: number;
  delay: number;
  duration: number;
  rotate: number;
  color: string;
  isEmoji?: boolean;
}

const CONFETTI_COLORS = ["#5ec8ff", "#d4b475", "#e7c1c9", "#8fd19e", "#a86b80"];

export const WineGlassHydration: React.FC<WineGlassHydrationProps> = ({
  dateKey = new Date().toISOString().slice(0, 10),
  targetGlasses = 3,
  ozPerGlass = 24,
  onChange,
}) => {
  const storageKey = `${STORAGE_PREFIX}${dateKey}`;

  const [glasses, setGlasses] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? Number(raw) : 0;
      return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
    } catch {
      return 0;
    }
  });

  const [slosh, setSlosh] = useState<{ amp: number; tilt: number; pouringIdx: number | null }>({
    amp: 2.8,
    tilt: 0,
    pouringIdx: null,
  });
  const [confettiBurst, setConfettiBurst] = useState<number>(0);
  const decayTimer = useRef<number | null>(null);
  const prevGlassesRef = useRef<number>(glasses);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? Number(raw) : 0;
      const next = Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
      setGlasses(next);
      prevGlassesRef.current = next;
    } catch {
      setGlasses(0);
      prevGlassesRef.current = 0;
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(glasses));
    } catch {
      // ignore storage quota errors
    }

    if (glasses > targetGlasses && glasses > prevGlassesRef.current) {
      setConfettiBurst((n) => n + 1);
    }
    prevGlassesRef.current = glasses;
    onChange?.(glasses);
  }, [glasses, targetGlasses, storageKey, onChange]);

  useEffect(() => {
    return () => {
      if (decayTimer.current) window.clearTimeout(decayTimer.current);
    };
  }, []);

  const triggerPour = (dir: 1 | -1, targetIdx: number) => {
    setSlosh({
      amp: dir > 0 ? 10 : 6,
      tilt: dir > 0 ? 18 : -10,
      pouringIdx: targetIdx,
    });
    if (decayTimer.current) window.clearTimeout(decayTimer.current);
    decayTimer.current = window.setTimeout(() => {
      setSlosh({ amp: 2.8, tilt: 0, pouringIdx: null });
    }, 650);
  };

  const step = (delta: number) => {
    setGlasses((prev) => {
      const next = Math.max(0, Math.min(targetGlasses + 4, prev + delta));
      if (next !== prev) {
        const idx = delta > 0 ? Math.min(targetGlasses - 1, prev) : Math.max(0, next);
        triggerPour(delta > 0 ? 1 : -1, idx);
      }
      return next;
    });
  };

  const glassFills = useMemo(() => {
    return Array.from({ length: targetGlasses }, (_, idx) => {
      const remaining = glasses - idx;
      if (remaining >= 1) return 1;
      if (remaining <= 0) return 0;
      return remaining;
    });
  }, [glasses, targetGlasses]);

  const confettiPieces = useMemo<ConfettiPiece[]>(() => {
    if (!confettiBurst) return [];
    return Array.from({ length: 28 }, (_, i) => ({
      id: confettiBurst * 100 + i,
      left: 4 + ((i * 37) % 92),
      delay: (i % 7) * 0.08,
      duration: 1.5 + (i % 5) * 0.25,
      rotate: ((i * 53) % 360) - 180,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      isEmoji: i % 6 === 0,
    }));
  }, [confettiBurst]);

  const totalOz = glasses * ozPerGlass;
  const targetOz = targetGlasses * ozPerGlass;

  return (
    <section className="mv-hydration-card" aria-label="Hydration wine glasses">
      {confettiPieces.length > 0 && (
        <div className="mv-confetti-layer" aria-hidden="true">
          {confettiPieces.map((p) => (
            <span
              key={p.id}
              className={p.isEmoji ? "mv-confetti-emoji" : "mv-confetti-piece"}
              style={{
                left: `${p.left}%`,
                animationDelay: `${p.delay}s`,
                animationDuration: `${p.duration}s`,
                backgroundColor: p.isEmoji ? undefined : p.color,
                ["--mv-rot" as string]: `${p.rotate}deg`,
              }}
            >
              {p.isEmoji ? "🎉" : ""}
            </span>
          ))}
        </div>
      )}

      <div className="mv-hydration-head">
        <div>
          <div className="mv-hydration-eyebrow">HYDRATION RITUAL</div>
          <div className="mv-hydration-title">
            {glasses} / {targetGlasses} glasses{" "}
            <span className="mv-hydration-sub">
              ({totalOz} / {targetOz} oz)
            </span>
            {glasses > targetGlasses && (
              <span className="mv-hydration-bonus"> · +{glasses - targetGlasses} bonus 🎉</span>
            )}
          </div>
        </div>

        <div className="mv-hydration-controls">
          <button
            type="button"
            className="mv-glass-btn"
            onClick={() => step(-1)}
            disabled={glasses <= 0}
            aria-label="Remove one glass of water"
          >
            −
          </button>
          <button
            type="button"
            className="mv-glass-btn mv-glass-btn--primary"
            onClick={() => step(1)}
            aria-label="Add one glass of water"
          >
            +
          </button>
        </div>
      </div>

      <div className="mv-glass-row">
        {glassFills.map((fill, i) => (
          <TracedWineGlass
            key={i}
            id={`wg-${dateKey}-${i}`}
            index={i + 1}
            fill={fill}
            sloshAmp={slosh.amp}
            tilt={slosh.pouringIdx === i ? slosh.tilt : 0}
            onClick={() => {
              const nextCount = glasses === i + 1 ? i : i + 1;
              triggerPour(nextCount >= glasses ? 1 : -1, i);
              setGlasses(nextCount);
            }}
          />
        ))}
      </div>
    </section>
  );
};

interface TracedWineGlassProps {
  id: string;
  index: number;
  fill: number;
  sloshAmp: number;
  tilt: number;
  onClick: () => void;
}

const TracedWineGlass: React.FC<TracedWineGlassProps> = ({
  id,
  index,
  fill,
  sloshAmp,
  tilt,
  onClick,
}) => {
  const clamped = Math.max(0, Math.min(1, fill));
  // Bowl interior in viewBox "0 0 316 460": top rim ~ 44, bottom of bowl ~ 274
  const bowlBottom = 280;
  const bowlTop = 50;
  const levelY =
    clamped === 0 ? bowlBottom + 28 : bowlBottom - clamped * (bowlBottom - bowlTop);

  // Inner bowl clip path so water fills ONLY the bowl and never the stem/base
  const bowlClipD = "M 104 46 L 212 46 C 234 106, 236 185, 206 238 C 188 268, 170 278, 158 282 C 146 278, 128 268, 110 238 C 80 185, 82 106, 104 46 Z";

  return (
    <button
      type="button"
      className="mv-wine-glass-hit"
      onClick={onClick}
      title={`Set hydration to ${index} ${index === 1 ? "glass" : "glasses"}`}
      style={{
        transform: `rotate(${tilt}deg)`,
        transformOrigin: "50% 60%",
      }}
    >
      <svg
        viewBox="0 0 316 460"
        className="mv-wine-glass-svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`bowl-clip-${id}`}>
            <path d={bowlClipD} />
          </clipPath>

          {/* Multi-stop water body: bright surface, clear mid, deep refraction base */}
          <linearGradient id={`blue-water-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b8e7ff" stopOpacity="0.88" />
            <stop offset="16%" stopColor="#5ab4ff" stopOpacity="0.82" />
            <stop offset="62%" stopColor="#2676dc" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#10397a" stopOpacity="0.98" />
          </linearGradient>

          <linearGradient id={`blue-water-back-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d9f3ff" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#1e63bf" stopOpacity="0.68" />
          </linearGradient>

          {/* Horizontal glass curvature shading (left highlight -> core -> right rim) */}
          <linearGradient id={`glass-refraction-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="18%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="52%" stopColor="#0b2244" stopOpacity="0.04" />
            <stop offset="84%" stopColor="#091b38" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#e8f6ff" stopOpacity="0.35" />
          </linearGradient>

          {/* Subtle caustic glow at the bottom of the bowl */}
          <radialGradient id={`caustic-${id}`} cx="50%" cy="88%" r="55%">
            <stop offset="0%" stopColor="#b9ecff" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#164b9e" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle full-glass silhouette backing */}
        <path
          d={TRACED_GLASS_PATH}
          transform="translate(0, 460) scale(0.1, -0.1)"
          fill="rgba(246, 234, 224, 0.07)"
          clipRule="evenodd"
        />

        {/* Liquid + refraction clipped strictly to the bowl */}
        <g clipPath={`url(#bowl-clip-${id})`}>
          <g
            style={{
              transform: `translateY(${levelY}px) rotate(${-tilt * 0.65}deg)`,
              transformOrigin: "158px 0px",
              transition: "transform 480ms cubic-bezier(0.22, 1.25, 0.36, 1)",
            }}
          >
            {/* Back wave */}
            <path
              className="mv-blue-wave-back"
              d={`M -120 0 Q -60 ${-sloshAmp}, 0 0 T 120 0 T 240 0 T 360 0 T 480 0 V 320 H -120 Z`}
              fill={`url(#blue-water-back-${id})`}
            />
            {/* Front wave */}
            <path
              className="mv-blue-wave-front"
              d={`M -120 4 Q -60 ${4 + sloshAmp * 0.85}, 0 4 T 120 4 T 240 4 T 360 4 T 480 4 V 320 H -120 Z`}
              fill={`url(#blue-water-${id})`}
            />
            {/* Caustic depth inside the water */}
            <rect
              x="-40"
              y="10"
              width="396"
              height="290"
              fill={`url(#caustic-${id})`}
            />
            {/* Elliptical surface meniscus */}
            {clamped > 0.02 && (
              <>
                <ellipse
                  cx="158"
                  cy="4"
                  rx={Math.max(36, 44 + clamped * 44)} ry="6"
                  fill="none"
                  stroke="#e9f8ff"
                  strokeWidth="2.4"
                  strokeOpacity="0.72"
                />
                <line
                  x1="68"
                  y1="3"
                  x2="248"
                  y2="3"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  strokeOpacity="0.55"
                />
              </>
            )}
          </g>

          {/* Glass wall curvature & specular streak over the water */}
          <rect
            x="76"
            y="44"
            width="164"
            height="244"
            fill={`url(#glass-refraction-${id})`}
            pointerEvents="none"
          />
          <path
            d="M 114 66 C 98 118, 98 182, 122 228"
            fill="none"
            stroke="#ffffff"
            strokeWidth="4"
            strokeLinecap="round"
            strokeOpacity="0.24"
            pointerEvents="none"
          />

          {/* Rising micro-bubbles */}
          {clamped > 0.15 && (
            <>
              <circle className="mv-bubble mv-b1" cx="122" cy={bowlBottom - 24} r="4.5" fill="#e9f8ff" />
              <circle className="mv-bubble mv-b2" cx="162" cy={bowlBottom - 14} r="3" fill="#e9f8ff" />
              <circle className="mv-bubble mv-b3" cx="194" cy={bowlBottom - 32} r="5" fill="#e9f8ff" />
            </>
          )}
        </g>

        {/* Crisp brass outline for full glass (bowl + stem + base) */}
        <path
          d={TRACED_GLASS_PATH}
          transform="translate(0, 460) scale(0.1, -0.1)"
          fill="none"
          stroke="var(--mv-champagne-brass, #D4B475)"
          strokeWidth="22"
          strokeOpacity="0.92"
        />
      </svg>
    </button>
  );
};
