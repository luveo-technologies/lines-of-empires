/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { BattleCanvas, BattleHudSync } from './components/BattleCanvas';
import { BattleHud } from './components/BattleHud';
import { CampaignCanvas } from './components/CampaignCanvas';
import { CampaignHud } from './components/CampaignHud';
import { InfantryViewer } from './components/InfantryViewer';
import { OutcomeModal, PauseModal } from './components/OutcomeModal';
import { TitleOverlay } from './components/TitleOverlay';
import { GlobalAudioToggle } from './components/GlobalAudioToggle';
import { soundEngine } from './game/audio';
import {
  buildBattleSummary,
  createBattleState,
  issueFormationOrder,
  issueHoldFireToggle,
  issueRallyOrder,
} from './game/battleSim';
import {
  createCampaign,
  endCampaignTurn,
  getPlayerArmy,
  loadCampaignSafe,
  marchPlayerArmy,
  recruitUnit,
  resolveCampaignBattle,
  saveCampaignSafe,
} from './game/campaignSim';
import {
  AppScreen,
  BattleState,
  BattleSummary,
  CampaignState,
  FormationType,
  QualityLevel,
  TheaterId,
  UnitType,
} from './game/types';

function makeInitialHud(s: BattleState): BattleHudSync {
  const playerStrength = Math.round(s.units.filter((u) => u.side === 'player').reduce((a, u) => a + u.strength, 0));
  const enemyStrength = Math.round(s.units.filter((u) => u.side === 'enemy').reduce((a, u) => a + u.strength, 0));
  return {
    phase: s.phase,
    turn: s.turn,
    executionProgress: 0,
    playerStrength,
    enemyStrength,
    playerInitial: s.playerInitial,
    enemyInitial: s.enemyInitial,
    elapsedTime: s.elapsedTime,
    selectedUnitId: s.selectedUnitId,
    units: s.units.map((u) => ({
      id: u.id,
      name: u.name,
      side: u.side,
      type: u.type,
      formation: u.formation,
      strength: Math.round(u.strength),
      maxStrength: u.maxStrength,
      morale: Math.round(u.morale),
      ammo: u.ammo,
      status: u.status,
      holdFire: u.order.holdFire,
      rallyCooldown: u.rallyCooldown,
      x: u.x,
      z: u.z,
      facing: u.facing,
    })),
  };
}

export default function App() {
  const autostart = useRef(
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1',
  );

  const [theater, setTheater] = useState<TheaterId>('waterloo');
  const [quality, setQuality] = useState<QualityLevel>('medium');
  const [screen, setScreen] = useState<AppScreen>(autostart.current ? 'battle' : 'title');
  const [orderMode, setOrderMode] = useState<'smart' | 'move' | 'attack'>('smart');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [summary, setSummary] = useState<BattleSummary | null>(null);
  const [battleKey, setBattleKey] = useState(0);
  const [cameraPresetReq, setCameraPresetReq] = useState<{ id: number; kind: 'overview' | 'closeup' | 'reset' } | null>(null);

  const [savedCampaign, setSavedCampaign] = useState<CampaignState | null>(() => loadCampaignSafe());
  const [campaign, setCampaign] = useState<CampaignState>(() => createCampaign('waterloo'));
  const [campaignProvinceId, setCampaignProvinceId] = useState<string | null>(null);

  const battleRef = useRef<BattleState>(createBattleState('waterloo', 'live'));
  const [hud, setHud] = useState<BattleHudSync>(() => makeInitialHud(battleRef.current));

  // Mirror game state machine to document.body.dataset.state
  useEffect(() => {
    if (screen === 'title') {
      document.body.dataset.state = 'title';
    } else if (summary) {
      document.body.dataset.state = 'gameover';
    } else if (paused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, summary, paused]);

  const startQuickBattle = useCallback(
    (targetTheater: TheaterId = theater) => {
      soundEngine.unlock();
      soundEngine.playDrumRoll();
      const fresh = createBattleState(targetTheater, 'live');
      battleRef.current = fresh;
      setTheater(targetTheater);
      setCampaignProvinceId(null);
      setHud(makeInitialHud(fresh));
      setSummary(null);
      setPaused(false);
      setOrderMode('smart');
      setBattleKey((k) => k + 1);
      setScreen('battle');
      (document.activeElement as HTMLElement | null)?.blur?.();
    },
    [theater],
  );

  const startNewCampaign = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playDrumRoll();
    const fresh = createCampaign(theater);
    setCampaign(fresh);
    saveCampaignSafe(fresh);
    setSavedCampaign(fresh);
    setSummary(null);
    setPaused(false);
    setScreen('campaign');
  }, [theater]);

  const continueCampaign = useCallback(() => {
    const loaded = loadCampaignSafe();
    if (loaded) {
      soundEngine.unlock();
      soundEngine.playClick();
      setCampaign(loaded);
      setTheater(loaded.id);
      setScreen('campaign');
    } else {
      startNewCampaign();
    }
  }, [startNewCampaign]);

  const handleSelectTheater = useCallback((nextTheater: TheaterId) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setTheater(nextTheater);
    const preview = createBattleState(nextTheater, 'live');
    battleRef.current = preview;
    setHud(makeInitialHud(preview));
    setBattleKey((k) => k + 1);
  }, []);

  const handleSelectUnit = useCallback((unitId: string | null) => {
    battleRef.current.selectedUnitId = unitId;
    setHud(makeInitialHud(battleRef.current));
  }, []);

  const handleFormation = useCallback((formation: FormationType) => {
    const st = battleRef.current;
    if (!st.selectedUnitId) return;
    soundEngine.unlock();
    soundEngine.playClick();
    issueFormationOrder(st, st.selectedUnitId, formation);
    setHud(makeInitialHud(st));
  }, []);

  const handleToggleHoldFire = useCallback(() => {
    const st = battleRef.current;
    if (!st.selectedUnitId) return;
    soundEngine.unlock();
    soundEngine.playClick();
    issueHoldFireToggle(st, st.selectedUnitId);
    setHud(makeInitialHud(st));
  }, []);

  const handleRally = useCallback(() => {
    const st = battleRef.current;
    if (!st.selectedUnitId) return;
    soundEngine.unlock();
    if (issueRallyOrder(st, st.selectedUnitId)) {
      soundEngine.playRally();
      setHud(makeInitialHud(st));
    }
  }, []);

  const handleTogglePause = useCallback(() => {
    if (screen !== 'battle' || summary) return;
    setPaused((prev) => {
      const next = !prev;
      battleRef.current.paused = next;
      return next;
    });
  }, [screen, summary]);

  const handleToggleMute = useCallback(() => {
    const m = soundEngine.toggleMute();
    setMuted(m);
  }, []);

  const handlePhaseChange = useCallback(() => {
    const st = battleRef.current;
    if (st.phase === 'victory' || st.phase === 'defeat') {
      const snap = buildBattleSummary(st, campaignProvinceId);
      setSummary(snap);
      soundEngine.playOutcome(snap.victory);
    }
    setHud(makeInitialHud(st));
  }, [campaignProvinceId]);

  const handleCameraPreset = useCallback((kind: 'overview' | 'closeup' | 'reset') => {
    setCameraPresetReq({ id: Date.now() + Math.random(), kind });
  }, []);

  // Campaign handlers
  const handleMarchProvince = useCallback((provinceId: string) => {
    setCampaign((prev) => {
      const next = marchPlayerArmy(prev, provinceId);
      saveCampaignSafe(next);
      setSavedCampaign(next);
      return next;
    });
  }, []);

  const handleSelectProvince = useCallback((provinceId: string) => {
    setCampaign((prev) => ({ ...prev, selectedProvinceId: provinceId }));
  }, []);

  const handleRecruit = useCallback((unitType: UnitType) => {
    soundEngine.unlock();
    soundEngine.playClick();
    setCampaign((prev) => {
      const next = recruitUnit(prev, unitType);
      saveCampaignSafe(next);
      setSavedCampaign(next);
      return next;
    });
  }, []);

  const handleEndCampaignTurn = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playDrumRoll();
    setCampaign((prev) => {
      const next = endCampaignTurn(prev);
      saveCampaignSafe(next);
      setSavedCampaign(next);
      return next;
    });
  }, []);

  const handleFightPendingBattle = useCallback(() => {
    const pending = campaign.pendingBattle;
    if (!pending) return;
    const pArmy = getPlayerArmy(campaign);
    const eArmy = pending.defenderArmyId
      ? campaign.armies.find((a) => a.id === pending.defenderArmyId)
      : undefined;
    const enemyRoster: UnitType[] = eArmy ? eArmy.units : ['general', 'line', 'line', 'skirmisher'];
    const fresh = createBattleState(
      pending.theater,
      'live',
      pArmy?.units,
      enemyRoster,
      `Battle of ${pending.provinceName}`,
      `${campaign.name} ${campaign.year}`,
    );
    battleRef.current = fresh;
    setTheater(pending.theater);
    setCampaignProvinceId(pending.provinceId);
    setHud(makeInitialHud(fresh));
    setSummary(null);
    setPaused(false);
    setBattleKey((k) => k + 1);
    setScreen('battle');
    soundEngine.unlock();
    soundEngine.playBugleCharge();
  }, [campaign]);

  const handleOutcomePrimary = useCallback(() => {
    if (!summary) return;
    if (summary.fromCampaignProvinceId !== null) {
      setCampaign((prev) => {
        const next = resolveCampaignBattle(prev, summary.victory);
        saveCampaignSafe(next);
        setSavedCampaign(next);
        return next;
      });
      setSummary(null);
      setCampaignProvinceId(null);
      setScreen('campaign');
    } else {
      startQuickBattle(theater);
    }
  }, [summary, startQuickBattle, theater]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (screen === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startQuickBattle(theater);
        }
        return;
      }

      if (e.code === 'KeyM') {
        handleToggleMute();
        return;
      }

      if (screen !== 'battle') return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (paused || summary) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePause();
        return;
      }

      if (e.code === 'KeyZ') handleFormation('line');
      else if (e.code === 'KeyX') handleFormation('column');
      else if (e.code === 'KeyC') handleFormation('square');
      else if (e.code === 'KeyF') handleRally();
      else if (e.code.startsWith('Digit')) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        const playerUnits = battleRef.current.units.filter((u) => u.side === 'player');
        if (idx >= 0 && idx < playerUnits.length) {
          handleSelectUnit(playerUnits[idx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    theater,
    paused,
    summary,
    startQuickBattle,
    handleToggleMute,
    handleTogglePause,
    handleFormation,
    handleRally,
    handleSelectUnit,
  ]);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#1c2026]">
      <GlobalAudioToggle muted={muted} onToggleMute={handleToggleMute} />
      {screen === 'infantry' ? (
        <InfantryViewer
          initialFaction="france"
          muted={muted}
          onToggleMute={handleToggleMute}
          onClose={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            setScreen('title');
          }}
        />
      ) : screen === 'campaign' ? (
        <>
          <CampaignCanvas
            campaign={campaign}
            onSelectProvince={handleSelectProvince}
            onMarchProvince={handleMarchProvince}
          />
          <CampaignHud
            campaign={campaign}
            onRecruit={handleRecruit}
            onEndTurn={handleEndCampaignTurn}
            onFightPendingBattle={handleFightPendingBattle}
            onReturnTitle={() => {
              setPaused(false);
              setSummary(null);
              setScreen('title');
            }}
          />
        </>
      ) : (
        <>
          <BattleCanvas
            key={`${theater}-${battleKey}-${quality}`}
            battleRef={battleRef}
            isTitleTour={screen === 'title'}
            theater={theater}
            orderMode={orderMode}
            cameraPresetReq={cameraPresetReq}
            onHudSync={setHud}
            onUnitSelect={handleSelectUnit}
            onPhaseChange={handlePhaseChange}
            quality={quality}
          />

          {screen === 'title' ? (
            <TitleOverlay
              theater={theater}
              hasSavedCampaign={savedCampaign !== null}
              quality={quality}
              onQualityChange={setQuality}
              onSelectTheater={handleSelectTheater}
              onQuickBattle={() => startQuickBattle(theater)}
              onStartCampaign={startNewCampaign}
              onContinueCampaign={continueCampaign}
              onOpenInfantry={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                setScreen('infantry');
              }}
            />
          ) : (
            <BattleHud
              hud={hud}
              playerFaction={battleRef.current.playerFaction}
              enemyFaction={battleRef.current.enemyFaction}
              title={battleRef.current.title}
              orderMode={orderMode}
              muted={muted}
              dockCollapsed={dockCollapsed}
              isCampaignBattle={campaignProvinceId !== null}
              onToggleDock={() => setDockCollapsed((v) => !v)}
              onSelectUnit={(id) => {
                soundEngine.unlock();
                soundEngine.playClick();
                handleSelectUnit(id);
              }}
              onFormation={handleFormation}
              onToggleHoldFire={handleToggleHoldFire}
              onRally={handleRally}
              onOrderModeChange={setOrderMode}
              onCameraPreset={handleCameraPreset}
              onToggleMute={handleToggleMute}
              onPause={handleTogglePause}
              onOpenCampaign={() => {
                setPaused(false);
                setSummary(null);
                setScreen('campaign');
              }}
            />
          )}

          {screen === 'battle' && paused && !summary && (
            <PauseModal
              onResume={handleTogglePause}
              onRestart={() => {
                if (campaignProvinceId !== null) handleFightPendingBattle();
                else startQuickBattle(theater);
              }}
              onTitle={() => {
                setPaused(false);
                setSummary(null);
                setScreen('title');
              }}
            />
          )}

          {screen === 'battle' && summary && (
            <OutcomeModal
              summary={summary}
              onPrimary={handleOutcomePrimary}
              onSecondary={() => {
                setSummary(null);
                setScreen('title');
              }}
            />
          )}
        </>
      )}
    </main>
  );
}
