import React, { useEffect, useMemo, useRef, useState } from 'react';

interface WineGlassHydrationProps {
  dateKey?: string;
  targetGlasses?: number;
  ozPerGlass?: number;
  onChange?: (glasses: number) => void;
}

const STORAGE_PREFIX = 'mv_hydration_glasses_v1:';
const WINE_GLASS_SRC = '/pinterest/wine.png';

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
          <WineGlassPng
            key={i}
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

interface WineGlassPngProps {
  index: number;
  fill: number; // 0..1
  sloshAmp: number;
  tilt: number;
  onClick: () => void;
}

const WineGlassPng: React.FC<WineGlassPngProps> = ({
  index,
  fill,
  sloshAmp,
  tilt,
  onClick,
}) => {
  const clamped = Math.max(0, Math.min(1, fill));
  // Keep liquid inside the bowl region (roughly top 8% to 66% of the PNG)
  const bowlTopPct = 8;
  const bowlBottomPct = 66;
  const levelPct =
    clamped === 0
      ? bowlBottomPct + 4
      : bowlBottomPct - clamped * (bowlBottomPct - bowlTopPct);

  const maskStyle: React.CSSProperties = {
    WebkitMaskImage: `url(${WINE_GLASS_SRC})`,
    maskImage: `url(${WINE_GLASS_SRC})`,
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
  };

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
      <div className="mv-wine-glass-png-wrap">
        {/* Sloshing water masked to wine.png */}
        <div className="mv-wine-glass-water-mask" style={maskStyle}>
          <div
            className="mv-wine-glass-water-fill"
            style={{
              top: `${levelPct}%`,
              transform: `rotate(${-tilt * 0.8}deg) scaleX(1.15)`,
            }}
          >
            <svg
              viewBox="0 0 240 40"
              preserveAspectRatio="none"
              className="mv-wine-wave-svg"
              aria-hidden="true"
            >
              <path
                className="mv-wave-back"
                d={`M0 14 Q30 ${14 - sloshAmp}, 60 14 T120 14 T180 14 T240 14 V40 H0 Z`}
                fill="rgba(168, 107, 128, 0.45)"
              />
              <path
                className="mv-wave-front"
                d={`M0 18 Q30 ${18 + sloshAmp * 0.85}, 60 18 T120 18 T180 18 T240 18 V40 H0 Z`}
                fill="rgba(107, 122, 90, 0.82)"
              />
            </svg>
          </div>
        </div>

        {/* Crisp glass artwork layered on top */}
        <img
          src={WINE_GLASS_SRC}
          alt=""
          aria-hidden="true"
          className="mv-wine-glass-img"
        />
      </div>
    </button>
  );
};
