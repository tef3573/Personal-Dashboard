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
  // Bowl interior in viewBox "0 0 316 460": top rim ~ 42, bottom of bowl ~ 274
  const bowlBottom = 274;
  const bowlTop = 44;
  const levelY =
    clamped === 0 ? bowlBottom + 24 : bowlBottom - clamped * (bowlBottom - bowlTop);

  // Inner bowl clip path so water fills ONLY the bowl and never the stem/base
  const bowlClipD =
    "M 66 44 L 250 44 C 254 132, 232 232, 158 274 C 84 232, 62 132, 66 44 Z";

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

          <linearGradient id={`blue-water-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8fd3ff" stopOpacity="0.94" />
            <stop offset="48%" stopColor="#3590f3" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#164b9e" stopOpacity="0.99" />
          </linearGradient>

          <linearGradient id={`blue-water-back-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#bce6ff" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#2673d6" stopOpacity="0.76" />
          </linearGradient>
        </defs>

        {/* Subtle full-glass silhouette backing */}
        <path
          d={TRACED_GLASS_PATH}
          transform="translate(0, 460) scale(0.1, -0.1)"
          fill="rgba(246, 234, 224, 0.08)"
          clipRule="evenodd"
        />

        {/* Blue water clipped strictly to the bowl */}
        <g clipPath={`url(#bowl-clip-${id})`}>
          <g
            style={{
              transform: `translateY(${levelY}px) rotate(${-tilt * 0.65}deg)`,
              transformOrigin: "158px 0px",
              transition: "transform 480ms cubic-bezier(0.22, 1.25, 0.36, 1)",
            }}
          >
            <path
              className="mv-blue-wave-back"
              d={`M -120 0 Q -60 ${-sloshAmp}, 0 0 T 120 0 T 240 0 T 360 0 T 480 0 V 320 H -120 Z`}
              fill={`url(#blue-water-back-${id})`}
            />
            <path
              className="mv-blue-wave-front"
              d={`M -120 4 Q -60 ${4 + sloshAmp * 0.85}, 0 4 T 120 4 T 240 4 T 360 4 T 480 4 V 320 H -120 Z`}
              fill={`url(#blue-water-${id})`}
            />
            {clamped > 0.02 && (
              <line
                x1="-60"
                y1="2"
                x2="376"
                y2="2"
                stroke="#dff4ff"
                strokeWidth="3"
                strokeOpacity="0.82"
              />
            )}
          </g>

          {clamped > 0.15 && (
            <>
              <circle className="mv-bubble mv-b1" cx="122" cy={bowlBottom - 26} r="5.5" fill="#dff4ff" fillOpacity="0.7" />
              <circle className="mv-bubble mv-b2" cx="164" cy={bowlBottom - 16} r="4" fill="#dff4ff" fillOpacity="0.6" />
              <circle className="mv-bubble mv-b3" cx="196" cy={bowlBottom - 34} r="6" fill="#dff4ff" fillOpacity="0.65" />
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
