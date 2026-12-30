import React, { useEffect, useMemo, useRef, useState } from 'react';

interface WineGlassHydrationProps {
  dateKey?: string;
  targetGlasses?: number;
  ozPerGlass?: number;
  onChange?: (glasses: number) => void;
}

const STORAGE_PREFIX = 'mv_hydration_glasses_v1:';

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
            {glasses} / {targetGlasses} glasses{' '}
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
          <WineGlassSVG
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

interface WineGlassSVGProps {
  id: string;
  index: number;
  fill: number; // 0..1
  sloshAmp: number;
  tilt: number;
  onClick: () => void;
}

// Tulip bowl path matching the reference silhouette (viewBox 0 0 120 185)
const BOWL_PATH =
  'M34 14 H86 C93 48, 94 82, 79 102 C71 112, 65 116, 63 122 H57 C55 116, 49 112, 41 102 C26 82, 27 48, 34 14 Z';

const WineGlassSVG: React.FC<WineGlassSVGProps> = ({
  id,
  index,
  fill,
  sloshAmp,
  tilt,
  onClick,
}) => {
  const bowlTop = 18;
  const bowlBottom = 114;
  const clamped = Math.max(0, Math.min(1, fill));
  const levelY =
    clamped === 0 ? bowlBottom + 12 : bowlBottom - clamped * (bowlBottom - bowlTop);

  const waveBackD = `
    M -40 ${levelY}
    Q -10 ${levelY - sloshAmp}, 20 ${levelY}
    T 80 ${levelY}
    T 140 ${levelY}
    T 200 ${levelY}
    L 200 140 L -40 140 Z
  `;

  const waveFrontD = `
    M -40 ${levelY + 2}
    Q 5 ${levelY + sloshAmp * 0.85}, 50 ${levelY + 2}
    T 140 ${levelY + 2}
    T 230 ${levelY + 2}
    L 230 140 L -40 140 Z
  `;

  return (
    <button
      type="button"
      className="mv-wine-glass-hit"
      onClick={onClick}
      title={`Set hydration to ${index} ${index === 1 ? 'glass' : 'glasses'}`}
      style={{
        transform: `rotate(${tilt * 0.45}deg)`,
      }}
    >
      <svg
        viewBox="0 0 120 185"
        className="mv-wine-glass-svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`bowl-clip-${id}`}>
            <path d={BOWL_PATH} />
          </clipPath>

          <linearGradient id={`water-front-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b8dcd6" stopOpacity="0.86" />
            <stop offset="48%" stopColor="var(--mv-botanical-sage, #6B7A5A)" stopOpacity="0.92" />
            <stop offset="100%" stopColor="var(--mv-deep-sage, #4E6042)" stopOpacity="0.98" />
          </linearGradient>

          <linearGradient id={`water-back-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--mv-dusty-rose, #E7C1C9)" stopOpacity="0.38" />
            <stop offset="100%" stopColor="var(--mv-botanical-sage, #6B7A5A)" stopOpacity="0.55" />
          </linearGradient>

          <linearGradient id={`glass-sheen-${id}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="25%" stopColor="#ffffff" stopOpacity="0.03" />
            <stop offset="82%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="var(--mv-champagne-brass, #D4B475)" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {/* Bowl interior */}
        <path d={BOWL_PATH} fill="rgba(246, 234, 224, 0.05)" />

        {/* Sloshing water + bubbles */}
        <g clipPath={`url(#bowl-clip-${id})`}>
          <g
            className="mv-wave-layer mv-wave-back"
            style={{ transform: `rotate(${-tilt}deg)`, transformOrigin: `60px ${levelY}px` }}
          >
            <path d={waveBackD} fill={`url(#water-back-${id})`} />
          </g>

          <g
            className="mv-wave-layer mv-wave-front"
            style={{ transform: `rotate(${-tilt * 1.15}deg)`, transformOrigin: `60px ${levelY}px` }}
          >
            <path d={waveFrontD} fill={`url(#water-front-${id})`} />
          </g>

          {clamped > 0.02 && (
            <line
              x1="26"
              y1={levelY}
              x2="94"
              y2={levelY}
              stroke="#f2faf8"
              strokeWidth="1.6"
              strokeOpacity="0.7"
              style={{
                transition: 'y1 420ms cubic-bezier(0.22, 1, 0.36, 1), y2 420ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          )}

          {clamped > 0.15 && (
            <>
              <circle className="mv-bubble mv-b1" cx="47" cy={bowlBottom - 4} r="2.2" />
              <circle className="mv-bubble mv-b2" cx="63" cy={bowlBottom} r="1.6" />
              <circle className="mv-bubble mv-b3" cx="73" cy={bowlBottom - 8} r="2.5" />
            </>
          )}
        </g>

        {/* Specular sheen */}
        <path d={BOWL_PATH} fill={`url(#glass-sheen-${id})`} pointerEvents="none" />

        {/* Stem & flared base */}
        <path
          d="M60 122 V166 M33 171 Q60 165 87 171"
          fill="none"
          stroke="var(--mv-champagne-brass, #D4B475)"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeOpacity="0.86"
        />

        {/* Tulip bowl outline */}
        <path
          d={BOWL_PATH}
          fill="none"
          stroke="var(--mv-dusty-rose, #E7C1C9)"
          strokeWidth="2.8"
          strokeLinejoin="round"
          strokeOpacity="0.82"
        />
      </svg>
    </button>
  );
};
