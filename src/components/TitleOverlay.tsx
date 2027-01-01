import { QualityLevel, TheaterId } from '../game/types';
import { QualitySelector } from './QualitySelector';

interface TitleOverlayProps {
  theater: TheaterId;
  hasSavedCampaign: boolean;
  quality: QualityLevel;
  onQualityChange: (quality: QualityLevel) => void;
  onSelectTheater: (theater: TheaterId) => void;
  onQuickBattle: () => void;
  onStartCampaign: () => void;
  onContinueCampaign: () => void;
  onOpenInfantry: () => void;
}

const THEATERS: Array<{ id: TheaterId; label: string; year: string }> = [
  { id: 'waterloo', label: 'Waterloo', year: '1815' },
  { id: 'italy', label: 'Italy', year: '1796' },
  { id: 'egypt', label: 'Egypt', year: '1798' },
];

export function TitleOverlay({
  theater,
  hasSavedCampaign,
  quality,
  onQualityChange,
  onSelectTheater,
  onQuickBattle,
  onStartCampaign,
  onContinueCampaign,
  onOpenInfantry,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
      <div className="flex items-start justify-between gap-4">
        {/* Upper-left calm negative-space lockup over live 3D battlefield tour */}
        <div className="pointer-events-auto max-w-md rounded-md p-6 sm:p-8 hud-panel">
          <div className="flex items-center gap-3 mb-3">
            <svg
              viewBox="0 0 48 48"
              className="h-11 w-11 shrink-0"
              aria-hidden="true"
            >
              <circle cx="24" cy="24" r="21" fill="#1d3b72" stroke="#d9b45a" strokeWidth="2.5" />
              <path
                d="M24 9 L27.5 18 L37 16 L30 23 L35 33 L24 27 L13 33 L18 23 L11 16 L20.5 18 Z"
                fill="#d9b45a"
              />
              <circle cx="24" cy="23" r="4" fill="#1d3b72" />
            </svg>
            <div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2e6] leading-none">
                Lines of Empire
              </h1>
              <p className="mt-1.5 text-xs tracking-wide text-[#d9b45a]">
                Real-Time Battles · Turn-Based Campaign
              </p>
            </div>
          </div>

          {/* Theater selector segmented control */}
          <div
            className="mt-5 grid grid-cols-3 gap-1 rounded p-1"
            style={{ backgroundColor: 'rgba(10, 12, 16, 0.55)', border: '1px solid rgba(196,166,102,0.22)' }}
            role="group"
            aria-label="Select theater"
          >
            {THEATERS.map((t) => {
              const active = theater === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheater(t.id)}
                  className={`hud-btn rounded px-2 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#d9b45a] text-[#171a20]'
                      : 'text-[#d9d2c2] hover:bg-white/10'
                  }`}
                >
                  {t.label} <span className="font-num opacity-75">{t.year}</span>
                </button>
              );
            })}
          </div>

          {/* Quality selector */}
          <div className="mt-4">
            <QualitySelector currentQuality={quality} onQualityChange={onQualityChange} />
          </div>

          {/* Primary Menu Actions (<= 3 actions total) */}
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              onClick={onQuickBattle}
              className="hud-btn w-full rounded bg-[#d9b45a] px-5 py-3 text-sm font-bold text-[#14171c] hover:bg-[#e7c772] cursor-pointer whitespace-nowrap"
            >
              Quick Battle
            </button>
            <button
              type="button"
              onClick={onStartCampaign}
              className="hud-btn w-full rounded px-5 py-2.5 text-sm font-semibold text-[#f4efe3] hover:bg-white/12 cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'rgba(29, 59, 114, 0.85)', border: '1px solid rgba(217,180,90,0.45)' }}
            >
              3D Campaign Map
            </button>
            {hasSavedCampaign && (
              <button
                type="button"
                onClick={onContinueCampaign}
                className="hud-btn w-full rounded px-4 py-2 text-xs font-semibold text-[#d9d2c2] hover:bg-white/10 cursor-pointer whitespace-nowrap"
                style={{ border: '1px solid rgba(255,255,255,0.18)' }}
              >
                Continue Saved Campaign
              </button>
            )}
          </div>
        </div>

        {/* Right-hand corner Infantryman 3D showcase button */}
        <button
          type="button"
          onClick={onOpenInfantry}
          className="pointer-events-auto hud-btn hud-panel flex items-center gap-2.5 rounded-md px-4 py-3 text-left text-[#f4efe3] hover:bg-white/12 cursor-pointer shrink-0"
          style={{ border: '1px solid rgba(217,180,90,0.55)' }}
        >
          <span
            className="flex h-8 w-8 items-center justify-center rounded bg-[#d9b45a]/20 text-[#d9b45a]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M9 5h6l-0.5 3.5h-5L9 5Z" />
              <circle cx="12" cy="10.5" r="2" />
              <path d="M8.5 20v-4.5c0-1.4 1.1-2.5 2.5-2.5h2c1.4 0 2.5 1.1 2.5 2.5V20" />
              <path d="M18 3v17" strokeLinecap="round" />
            </svg>
          </span>
          <span className="leading-tight">
            <span className="block font-display text-sm font-bold text-[#f7f2e6] whitespace-nowrap">
              3D Units &amp; Drills
            </span>
            <span className="block text-[10px] tracking-wide text-[#d9b45a] whitespace-nowrap">
              Infantry · Cavalry · Artillery
            </span>
          </span>
        </button>
      </div>

      {/* Bottom clean borderless control hint */}
      <div className="text-center text-xs font-medium tracking-wide text-[#f7f2e6]" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}>
        Click Unit · Click Ground to Move · Drag Right-Click for Facing · WASD Camera · Space Pause
      </div>
    </div>
  );
}
