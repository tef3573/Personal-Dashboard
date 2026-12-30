import React, { useEffect, useMemo, useRef, useState } from "react";

interface WineGlassHydrationProps {
  dateKey?: string;
  targetGlasses?: number;
  ozPerGlass?: number;
  onChange?: (glasses: number) => void;
}

const STORAGE_PREFIX = "mv_hydration_glasses_v1:";
const TRACED_GLASS_PATH = "M1026 4158 c-58 -190 -127 -511 -160 -738 -58 -404 -78 -881 -43 -1010 43 -160 110 -277 217 -380 79 -76 144 -117 260 -165 101 -42 152 -88 180 -162 19 -51 20 -78 20 -486 -1 -461 -2 -474 -51 -535 -46 -58 -89 -73 -368 -128 -200 -40 -268 -57 -278 -70 -33 -45 -58 -44 762 -44 820 0 795 -1 762 44 -10 13 -79 30 -279 70 -303 60 -339 74 -385 154 l-28 47 0 465 c0 458 0 466 22 505 34 63 82 102 178 143 50 21 110 51 135 67 190 120 314 315 350 548 23 153 -15 692 -75 1055 -27 162 -100 483 -141 620 l-25 82 -514 0 -514 0 -25 -82z m1008 -60 c97 -436 164 -1088 154 -1488 -4 -148 -7 -173 -31 -240 -87 -240 -292 -393 -568 -425 -121 -14 -328 63 -440 164 -74 66 -142 168 -176 261 -25 69 -27 89 -31 265 -9 411 57 1034 154 1468 l16 67 453 0 453 0 16 -72z";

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

  const [slosh, setSlosh] = useState<{ amp: number; tilt: number; dir: 1 | -1 }>({
    amp: 2.2,
    tilt: 0,
    dir: 1,
  });
  const decayTimer = useRef<number | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? Number(raw) : 0;
      setGlasses(Number.isFinite(parsed) ? Math.max(0, parsed) : 0);
    } catch {
      setGlasses(0);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(glasses));
    } catch {
      // ignore storage quota errors
    }
    onChange?.(glasses);
  }, [glasses, storageKey, onChange]);

  useEffect(() => {
    return () => {
      if (decayTimer.current) window.clearTimeout(decayTimer.current);
    };
  }, []);

  const triggerSlosh = (dir: 1 | -1) => {
    setSlosh({ amp: 7.5, tilt: dir * 6.5, dir });
    if (decayTimer.current) window.clearTimeout(decayTimer.current);
    decayTimer.current = window.setTimeout(() => {
      setSlosh((prev) => ({ ...prev, amp: 2.2, tilt: 0 }));
    }, 650);
  };

  const step = (delta: number) => {
    setGlasses((prev) => {
      const next = Math.max(0, Math.min(targetGlasses + 3, prev + delta));
      if (next !== prev) triggerSlosh(delta > 0 ? 1 : -1);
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

  const totalOz = glasses * ozPerGlass;
  const targetOz = targetGlasses * ozPerGlass;

  return (
    <section className="mv-hydration-card" aria-label="Hydration wine glasses">
      <div className="mv-hydration-head">
        <div>
          <div className="mv-hydration-eyebrow">HYDRATION RITUAL</div>
          <div className="mv-hydration-title">
            {glasses} / {targetGlasses} glasses{" "}
            <span className="mv-hydration-sub">
              ({totalOz} / {targetOz} oz)
            </span>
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
            tilt={slosh.tilt}
            onClick={() => {
              const nextCount = glasses === i + 1 ? i : i + 1;
              triggerSlosh(nextCount >= glasses ? 1 : -1);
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
  // Potrace coords are flipped via scale(0.1, -0.1) inside translate(0, 460)
  // Bowl top ~ 440, bowl bottom ~ 1800 in potrace space
  const bowlBottomY = 1800;
  const bowlTopY = 440;
  const levelY =
    clamped === 0 ? bowlBottomY + 260 : bowlBottomY - clamped * (bowlBottomY - bowlTopY);
  const amp = sloshAmp * 28;

  const waveFrontD = `
    M -1200 ${levelY}
    Q -600 ${levelY + amp}, 0 ${levelY}
    T 1200 ${levelY}
    T 2400 ${levelY}
    T 3600 ${levelY}
    T 4800 ${levelY}
    L 4800 -600 L -1200 -600 Z
  `;

  return (
    <button
      type="button"
      className="mv-wine-glass-hit"
      onClick={onClick}
      title={`Set hydration to ${index} ${index === 1 ? "glass" : "glasses"}`}
      style={{ transform: `rotate(${tilt * 0.45}deg)` }}
    >
      <svg
        viewBox="0 0 316 460"
        className="mv-wine-glass-svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`traced-clip-${id}`}>
            <g transform="translate(0, 460) scale(0.1, -0.1)">
              <path d={TRACED_GLASS_PATH} />
            </g>
          </clipPath>

          <linearGradient id={`traced-water-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b8dcd6" stopOpacity="0.88" />
            <stop offset="55%" stopColor="var(--mv-botanical-sage, #6B7A5A)" stopOpacity="0.93" />
            <stop offset="100%" stopColor="var(--mv-deep-sage, #4E6042)" stopOpacity="0.98" />
          </linearGradient>
        </defs>

        {/* Subtle glass silhouette fill */}
        <g transform="translate(0, 460) scale(0.1, -0.1)">
          <path
            d={TRACED_GLASS_PATH}
            fill="rgba(246, 234, 224, 0.14)"
          />
        </g>

        {/* Sloshing water clipped inside the traced glass */}
        <g clipPath={`url(#traced-clip-${id})`}>
          <g transform="translate(0, 460) scale(0.1, -0.1)">
            <g
              className="mv-wave-layer mv-wave-front"
              style={{
                transform: `rotate(${-tilt * 1.1}deg)`,
                transformOrigin: `1580px ${levelY}px`,
              }}
            >
              <path d={waveFrontD} fill={`url(#traced-water-${id})`} />
            </g>
          </g>
        </g>

        {/* Brass/rose outline */}
        <g transform="translate(0, 460) scale(0.1, -0.1)">
          <path
            d={TRACED_GLASS_PATH}
            fill="none"
            stroke="var(--mv-champagne-brass, #D4B475)"
            strokeWidth="28"
            strokeOpacity="0.88"
          />
        </g>
      </svg>
    </button>
  );
};
