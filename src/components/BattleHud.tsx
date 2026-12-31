import {
  ChevronDown,
  ChevronUp,
  Eye,
  Flag,
  Pause,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FACTION_PALETTES, FactionId, FormationType, UNIT_STATS } from '../game/types';
import { BattleHudSync } from './BattleCanvas';

interface BattleHudProps {
  hud: BattleHudSync;
  playerFaction: FactionId;
  enemyFaction: FactionId;
  title: string;
  orderMode: 'smart' | 'move' | 'attack';
  muted: boolean;
  dockCollapsed: boolean;
  isCampaignBattle: boolean;
  onToggleDock: () => void;
  onSelectUnit: (unitId: string) => void;
  onFormation: (formation: FormationType) => void;
  onToggleHoldFire: () => void;
  onRally: () => void;
  onOrderModeChange: (m: 'smart' | 'move' | 'attack') => void;
  onCameraPreset: (kind: 'overview' | 'closeup' | 'reset') => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenCampaign: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export function BattleHud({
  hud,
  playerFaction,
  enemyFaction,
  title,
  orderMode,
  muted,
  dockCollapsed,
  isCampaignBattle,
  onToggleDock,
  onSelectUnit,
  onFormation,
  onToggleHoldFire,
  onRally,
  onOrderModeChange,
  onCameraPreset,
  onToggleMute,
  onPause,
  onOpenCampaign,
}: BattleHudProps) {
  const playerUnits = hud.units.filter((u) => u.side === 'player');
  const selected = hud.units.find((u) => u.id === hud.selectedUnitId) ?? null;
  const pPal = FACTION_PALETTES[playerFaction];
  const ePal = FACTION_PALETTES[enemyFaction];

  const totalPower = Math.max(1, hud.playerStrength + hud.enemyStrength);
  const playerPct = Math.round((hud.playerStrength / totalPower) * 100);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Row: Left Balance of Power, Right Compact Utility Controls */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-left Balance of Power */}
        <div className="pointer-events-auto hud-panel rounded px-3.5 py-2.5 min-w-[230px] sm:min-w-[270px]">
          <div className="flex items-center justify-between gap-3 text-[11px] font-semibold">
            <span className="text-[#f4efe3] truncate">{title}</span>
            <span className="font-num text-[#d9b45a] whitespace-nowrap">
              {formatClock(hud.elapsedTime)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-xs font-bold">
            <span className="font-num text-[#a9c5f5] min-w-[34px]">{hud.playerStrength}</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded-sm bg-[#2b1a18] flex border border-white/15">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${playerPct}%`, backgroundColor: pPal.banner }}
              />
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${100 - playerPct}%`, backgroundColor: ePal.banner }}
              />
            </div>
            <span className="font-num text-[#f0a59e] min-w-[34px] text-right">{hud.enemyStrength}</span>
          </div>
        </div>

        {/* Top-right Minimal Square Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => { e.currentTarget.blur(); onCameraPreset('closeup'); }}
            aria-label="Zoom to unit"
            className="hud-btn hud-panel rounded p-2 text-[#f4efe3] hover:bg-white/10 cursor-pointer"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => { e.currentTarget.blur(); onCameraPreset('overview'); }}
            aria-label="Reset camera"
            className="hud-btn hud-panel rounded p-2 text-[#f4efe3] hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => { e.currentTarget.blur(); onToggleMute(); }}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="hud-btn hud-panel rounded p-2 text-[#f4efe3] hover:bg-white/10 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          {!isCampaignBattle && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => { e.currentTarget.blur(); onOpenCampaign(); }}
              className="hud-btn hud-panel rounded px-2.5 py-2 text-[11px] font-semibold text-[#d9b45a] hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              Campaign
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => { e.currentTarget.blur(); onPause(); }}
            aria-label="Pause battle"
            className="hud-btn hud-panel rounded p-2 text-[#f4efe3] hover:bg-white/10 cursor-pointer"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Dock + Corner Minimap */}
      <div className="flex items-end justify-between gap-3">
        {/* Compact Corner Tactical Minimap (Lines of Battle clarity) */}
        <div
          className="pointer-events-auto hidden md:block hud-panel rounded p-1.5 shrink-0"
          aria-label="Battlefield minimap"
        >
          <svg viewBox="-76 -76 152 152" className="h-24 w-24 rounded-sm" style={{ backgroundColor: '#2c3328' }}>
            <line x1="0" y1="-76" x2="0" y2="76" stroke="rgba(217,180,90,0.18)" strokeWidth="3" />
            {hud.units.map((u) => {
              if (u.status === 'broken' || u.strength <= 0) return null;
              const fill = u.side === 'player' ? '#4d82e3' : '#e05a4f';
              const isSel = u.id === hud.selectedUnitId;
              return (
                <circle
                  key={u.id}
                  cx={u.x}
                  cy={u.z}
                  r={isSel ? 6.5 : 4.5}
                  fill={fill}
                  stroke={isSel ? '#ffe68c' : 'rgba(0,0,0,0.6)'}
                  strokeWidth={isSel ? 2.2 : 1}
                />
              );
            })}
          </svg>
        </div>

        {/* Center Collapsible Command Dock */}
        <div className="pointer-events-auto mx-auto flex flex-col items-center max-w-[940px] w-full">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => { e.currentTarget.blur(); onToggleDock(); }}
            className="hud-btn mb-1 flex items-center gap-1 rounded-t px-3 py-1 text-[10px] font-semibold text-[#e6dec9] cursor-pointer"
            style={{ backgroundColor: 'rgba(20, 23, 28, 0.88)', border: '1px solid rgba(196,166,102,0.32)', borderBottom: 'none' }}
          >
            {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {dockCollapsed ? 'Show Orders' : 'Hide Orders'}
          </button>

          {!dockCollapsed && (
            <div className="hud-panel w-full rounded px-3 py-2.5 flex flex-col gap-2">
              {/* Row 1: Formation & Action Controls + Primary Execute Button */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {selected && selected.side === 'player' ? (
                    <>
                      <span className="text-xs font-bold text-[#f4efe3] pr-1.5 whitespace-nowrap">
                        {selected.name}
                      </span>
                      {UNIT_STATS[selected.type].allowedFormations.map((f) => {
                        const active = selected.formation === f;
                        return (
                          <button
                            key={f}
                            type="button"
                            tabIndex={-1}
                            onClick={(e) => { e.currentTarget.blur(); onFormation(f); }}
                            className={`hud-btn rounded px-2.5 py-1.5 text-[11px] font-bold capitalize cursor-pointer whitespace-nowrap ${
                              active
                                ? 'bg-[#d9b45a] text-[#14171c]'
                                : 'bg-white/8 text-[#e6dec9] hover:bg-white/15'
                            }`}
                          >
                            {f}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => { e.currentTarget.blur(); onOrderModeChange(orderMode === 'attack' ? 'smart' : 'attack'); }}
                        className={`hud-btn rounded px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          orderMode === 'attack'
                            ? 'bg-[#c93e32] text-white'
                            : 'bg-white/8 text-[#e6dec9] hover:bg-white/15'
                        }`}
                      >
                        Charge
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        onClick={(e) => { e.currentTarget.blur(); onToggleHoldFire(); }}
                        className={`hud-btn rounded px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                          selected.holdFire
                            ? 'bg-[#6e5628] text-[#fff0c4]'
                            : 'bg-white/8 text-[#e6dec9] hover:bg-white/15'
                        }`}
                      >
                        {selected.holdFire ? 'Holding Fire' : 'Fire at Will'}
                      </button>
                      <button
                        type="button"
                        tabIndex={-1}
                        disabled={selected.rallyCooldown > 0}
                        onClick={(e) => { e.currentTarget.blur(); onRally(); }}
                        className="hud-btn flex items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-semibold bg-white/8 text-[#e6dec9] hover:bg-white/15 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        <Flag className="h-3 w-3" />
                        {selected.rallyCooldown > 0 ? `${Math.ceil(selected.rallyCooldown)}s` : 'Rally'}
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-[#b5ae9e]">Select a friendly battalion below or on the field.</span>
                  )}
                </div>

                <span className="text-[10px] font-semibold tracking-wide text-[#d9b45a] uppercase whitespace-nowrap">
                  Real-Time · Space Pause
                </span>
              </div>

              {/* Row 2: Crisp Unit Cards */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {playerUnits.map((u, idx) => {
                  const isSel = u.id === hud.selectedUnitId;
                  const broken = u.status === 'broken' || u.strength <= 0;
                  const routing = u.status === 'routing';
                  const strPct = Math.round((u.strength / Math.max(1, u.maxStrength)) * 100);
                  const moraleColor = routing
                    ? '#e8e6e1'
                    : u.morale > 55
                      ? '#55b86a'
                      : u.morale > 34
                        ? '#e0b44a'
                        : '#d9534f';
                  return (
                    <button
                      key={u.id}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => { e.currentTarget.blur(); onSelectUnit(u.id); }}
                      className={`hud-btn shrink-0 rounded px-2 py-1.5 text-left cursor-pointer min-w-[88px] ${
                        broken ? 'opacity-35' : ''
                      }`}
                      style={{
                        backgroundColor: isSel ? 'rgba(217, 180, 90, 0.22)' : 'rgba(255, 255, 255, 0.06)',
                        border: isSel ? '1.5px solid #e6c670' : '1px solid rgba(255,255,255,0.12)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                        <span className="text-[#f4efe3] truncate">{UNIT_STATS[u.type].shortLabel}</span>
                        <span className="font-num text-[#c7beaa]">{idx + 1}</span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[11px] font-num font-bold text-[#f7f2e6]">
                        <span>{u.strength}</span>
                        {u.formation === 'square' && <Shield className="h-3 w-3 text-[#e6c670]" />}
                      </div>
                      <div className="mt-1 h-1 w-full rounded bg-black/50 overflow-hidden">
                        <div className="h-full bg-[#6fa0f0]" style={{ width: `${strPct}%` }} />
                      </div>
                      <div className="mt-0.5 h-1 w-full rounded bg-black/50 overflow-hidden">
                        <div className="h-full" style={{ width: `${Math.max(4, u.morale)}%`, backgroundColor: moraleColor }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
