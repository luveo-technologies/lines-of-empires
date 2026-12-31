import { BattleSummary } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({ onResume, onRestart, onTitle }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
      <div className="hud-panel rounded-md p-6 w-full max-w-xs text-center">
        <h2 className="font-display text-2xl font-bold text-[#f7f2e6]">Paused</h2>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="hud-btn rounded bg-[#d9b45a] px-4 py-2.5 text-sm font-bold text-[#14171c] hover:bg-[#ebd07a] cursor-pointer"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="hud-btn rounded bg-white/10 px-4 py-2 text-sm font-semibold text-[#f4efe3] hover:bg-white/15 cursor-pointer"
          >
            Restart Battle
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="hud-btn rounded bg-white/6 px-4 py-2 text-sm font-semibold text-[#d9d2c2] hover:bg-white/12 cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}

interface OutcomeModalProps {
  summary: BattleSummary;
  onPrimary: () => void;
  onSecondary: () => void;
}

export function OutcomeModal({ summary, onPrimary, onSecondary }: OutcomeModalProps) {
  const isCampaign = summary.fromCampaignProvinceId !== null;
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div className="hud-panel rounded-md p-7 w-full max-w-sm text-center">
        <p className="text-xs font-semibold tracking-wide text-[#d9b45a]">
          {summary.victory ? 'Field Secured' : 'Line Broken'}
        </p>
        <h2 className="font-display text-3xl font-bold text-[#f7f2e6] mt-1">
          {summary.victory ? 'Victory' : 'Defeat'}
        </h2>
        <p className="mt-1.5 text-xs text-[#d9d2c2]">{summary.reason}</p>

        <div className="mt-5 grid grid-cols-3 gap-2 text-center">
          <div className="rounded p-2.5" style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}>
            <div className="font-num text-lg font-bold text-[#a9c5f5]">{summary.playerRemaining}</div>
            <div className="text-[10px] text-[#b5ae9e]">Remaining</div>
          </div>
          <div className="rounded p-2.5" style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}>
            <div className="font-num text-lg font-bold text-[#f0a59e]">{summary.enemyLost}</div>
            <div className="text-[10px] text-[#b5ae9e]">Enemy Lost</div>
          </div>
          <div className="rounded p-2.5" style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}>
            <div className="font-num text-lg font-bold text-[#e6c670]">{summary.turns}</div>
            <div className="text-[10px] text-[#b5ae9e]">Turns</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onPrimary}
            className="hud-btn rounded bg-[#d9b45a] px-4 py-2.5 text-sm font-bold text-[#14171c] hover:bg-[#ebd07a] cursor-pointer"
          >
            {isCampaign ? 'Return to Campaign' : 'Play Again'}
          </button>
          <button
            type="button"
            onClick={onSecondary}
            className="hud-btn rounded bg-white/10 px-4 py-2 text-sm font-semibold text-[#f4efe3] hover:bg-white/15 cursor-pointer"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
