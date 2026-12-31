import { Swords, Users } from 'lucide-react';
import { getPlayerArmy } from '../game/campaignSim';
import { CampaignState, UNIT_STATS, UnitType } from '../game/types';

interface CampaignHudProps {
  campaign: CampaignState;
  onRecruit: (type: UnitType) => void;
  onEndTurn: () => void;
  onFightPendingBattle: () => void;
  onReturnTitle: () => void;
}

const RECRUIT_OPTIONS: UnitType[] = ['line', 'skirmisher', 'cavalry', 'artillery'];

export function CampaignHud({
  campaign,
  onRecruit,
  onEndTurn,
  onFightPendingBattle,
  onReturnTitle,
}: CampaignHudProps) {
  const playerArmy = getPlayerArmy(campaign);
  const objectivesTotal = campaign.provinces.filter((p) => p.isObjective).length;
  const objectivesHeld = campaign.provinces.filter((p) => p.isObjective && p.owner === 'player').length;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4">
      {/* Top Strip: Campaign Name, Gold, Turn, Objectives */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto hud-panel rounded px-4 py-2.5 flex items-center gap-5 flex-wrap">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f7f2e6] leading-tight">
              {campaign.name} {campaign.year}
            </h2>
            <p className="text-[11px] text-[#d9d2c2] mt-0.5">{campaign.logMessage}</p>
          </div>
          <div className="flex items-center gap-4 text-xs font-num">
            <div>
              <span className="block text-[10px] font-sans text-[#b5ae9e]">Treasury</span>
              <span className="font-bold text-[#e6c670]">{campaign.gold}g</span>
            </div>
            <div>
              <span className="block text-[10px] font-sans text-[#b5ae9e]">Turn</span>
              <span className="font-bold text-[#f4efe3]">{campaign.turn}</span>
            </div>
            <div>
              <span className="block text-[10px] font-sans text-[#b5ae9e]">Objectives</span>
              <span className="font-bold text-[#f4efe3]">{objectivesHeld}/{objectivesTotal}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onReturnTitle}
          className="pointer-events-auto hud-btn hud-panel rounded px-3.5 py-2 text-xs font-semibold text-[#f4efe3] hover:bg-white/10 cursor-pointer whitespace-nowrap"
        >
          Title
        </button>
      </div>

      {/* Pending Battle Banner */}
      {campaign.pendingBattle && (
        <div className="pointer-events-auto mx-auto hud-panel rounded px-6 py-4 text-center max-w-sm">
          <p className="text-xs font-semibold text-[#d9b45a]">Engagement Pending</p>
          <h3 className="font-display text-2xl font-bold text-[#f7f2e6] mt-0.5">
            Battle of {campaign.pendingBattle.provinceName}
          </h3>
          <button
            type="button"
            onClick={onFightPendingBattle}
            className="hud-btn mt-4 w-full flex items-center justify-center gap-2 rounded bg-[#d9b45a] px-5 py-2.5 text-sm font-bold text-[#14171c] hover:bg-[#ebd07a] cursor-pointer"
          >
            <Swords className="h-4 w-4" />
            Fight 3D Battle
          </button>
        </div>
      )}

      {/* Campaign Victory Banner */}
      {campaign.status === 'victory' && (
        <div className="pointer-events-auto mx-auto hud-panel rounded px-6 py-5 text-center max-w-sm">
          <h3 className="font-display text-2xl font-bold text-[#e6c670]">Campaign Victorious</h3>
          <p className="mt-1 text-xs text-[#e6dec9]">
            All objectives secured in {campaign.turn} turns.
          </p>
          <button
            type="button"
            onClick={onReturnTitle}
            className="hud-btn mt-4 rounded bg-[#d9b45a] px-5 py-2.5 text-sm font-bold text-[#14171c] hover:bg-[#ebd07a] cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      )}

      {/* Bottom Bar: Army Roster, Recruit, End Turn */}
      <div className="pointer-events-auto mx-auto hud-panel rounded px-4 py-3 flex flex-wrap items-center justify-between gap-4 max-w-[920px] w-full">
        <div className="flex items-center gap-3">
          <Users className="h-4 w-4 text-[#d9b45a] shrink-0" />
          <div className="text-xs">
            <span className="font-bold text-[#f4efe3]">{playerArmy?.name ?? 'Grand Army'}</span>
            <span className="ml-2 font-num text-[#c7beaa]">
              {playerArmy?.units.length ?? 0}/10 regiments
            </span>
            <span className="ml-2 text-[#d9b45a]">
              {playerArmy?.movedThisTurn ? '· Marched' : '· Click highlighted city to march'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {RECRUIT_OPTIONS.map((t) => {
            const st = UNIT_STATS[t];
            const disabled = !playerArmy || playerArmy.units.length >= 10 || campaign.gold < st.cost || !!campaign.pendingBattle;
            return (
              <button
                key={t}
                type="button"
                disabled={disabled}
                onClick={() => onRecruit(t)}
                className="hud-btn rounded px-2.5 py-1.5 text-[11px] font-semibold bg-white/8 text-[#f4efe3] hover:bg-white/15 disabled:opacity-35 cursor-pointer whitespace-nowrap"
              >
                + {st.shortLabel} <span className="font-num text-[#e6c670]">{st.cost}g</span>
              </button>
            );
          })}

          <button
            type="button"
            disabled={!!campaign.pendingBattle || campaign.status !== 'active'}
            onClick={onEndTurn}
            className="hud-btn ml-1 rounded bg-[#d9b45a] px-4 py-1.5 text-xs font-bold text-[#14171c] hover:bg-[#ebd07a] disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            End Turn
          </button>
        </div>
      </div>
    </div>
  );
}
