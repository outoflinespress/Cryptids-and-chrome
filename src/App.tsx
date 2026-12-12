import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Gamepad2,
  Info,
  Play,
  RotateCcw,
  Settings,
  Trash2,
  Trophy,
  Truck,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { GarageModal } from './components/GarageModal';
import { HudOverlay } from './components/HudOverlay';
import { IntroMovieOverlay, type IntroPhase } from './components/IntroMovieOverlay';
import { MonsterArtwork } from './components/MonsterArtwork';
import { MonsterRadioWidget } from './components/MonsterRadioWidget';
import { MonsterTruckArtwork } from './components/MonsterTruckArtwork';
import { RunResultsCard } from './components/RunResultsCard';
import { CreditsModal, SettingsModal } from './components/TitleModals';
import { soundEngine } from './game/audio';
import {
  gamepadManager,
  getControllerGlyphs,
  type ControllerInfo,
  type GamepadFrameState,
} from './game/gamepad';
import { monsterRadio } from './game/monsterRadio';
import {
  countAffordableUpgrades,
  DEFAULT_SAVE,
  getBike,
  getRider,
  hasUnlockedAllCryptids,
  loadSave,
  persistSave,
  RIDERS,
  SECRET_MONSTER_TRUCK,
} from './game/catalog';
import { CryptidGame3DEngine, type TouchControlId } from './game/engine3d';
import {
  DreadSpendId,
  GameScreen,
  HudSnapshot,
  PlayerSave,
  RiderId,
  RunSummaryData,
  ScareMechanicId,
} from './game/types';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CryptidGame3DEngine | null>(null);

  const [save, setSave] = useState<PlayerSave>(() => loadSave());
  const [introPhase, setIntroPhase] = useState<IntroPhase>('PROMPT');
  const [screen, setScreen] = useState<GameScreen>('TITLE');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [summary, setSummary] = useState<RunSummaryData | null>(null);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [titleModal, setTitleModal] = useState<'none' | 'settings' | 'credits'>('none');
  const [showTruckUnlockBanner, setShowTruckUnlockBanner] = useState(false);
  const [controllerInfo, setControllerInfo] = useState<ControllerInfo>(() =>
    gamepadManager.getInfo(),
  );

  const saveRef = useRef(save);
  saveRef.current = save;

  const prevSecretTruckUnlockedRef = useRef(save.unlockedSecretTruck);

  const screenRef = useRef(screen);
  screenRef.current = screen;

  const titleModalRef = useRef(titleModal);
  titleModalRef.current = titleModal;

  const introPhaseRef = useRef(introPhase);
  introPhaseRef.current = introPhase;

  const introEndedAtRef = useRef(0);

  const menuActionsRef = useRef<{
    startRun: () => void;
    bankAndExit: () => void;
    transitionScreen: (next: GameScreen) => void;
    cycleQuickRider: (dir: -1 | 1) => void;
  }>({
    startRun: () => {},
    bankAndExit: () => {},
    transitionScreen: () => {},
    cycleQuickRider: () => {},
  });

  useEffect(() => {
    return gamepadManager.subscribe(setControllerInfo);
  }, []);

  // Celebrate when the player unlocks the final cryptid and earns Bigfoot's monster truck
  useEffect(() => {
    if (save.unlockedSecretTruck && !prevSecretTruckUnlockedRef.current) {
      prevSecretTruckUnlockedRef.current = true;
      setShowTruckUnlockBanner(true);
      soundEngine.playRescueFanfare();
      gamepadManager.rumble(0.85, 0.9, 320);
    } else if (!save.unlockedSecretTruck) {
      prevSecretTruckUnlockedRef.current = false;
      setShowTruckUnlockBanner(false);
    }
  }, [save.unlockedSecretTruck]);

  const updateSave = useCallback((updater: (prev: PlayerSave) => PlayerSave) => {
    setSave((prev) => {
      const updated = updater(prev);
      const unlockedSecretTruck =
        updated.unlockedSecretTruck || hasUnlockedAllCryptids(updated.unlockedRiders);
      const next: PlayerSave =
        unlockedSecretTruck === updated.unlockedSecretTruck
          ? updated
          : { ...updated, unlockedSecretTruck };
      persistSave(next);
      return next;
    });
  }, []);

  // Reliably sync any rider, bike, upgrade, or cosmetic change to the 3D engine
  useEffect(() => {
    engineRef.current?.syncSave(save);
  }, [save]);

  // Mount Three.js engine once cleanly
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new CryptidGame3DEngine(mount, saveRef.current, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onMonsterRescued: (riderId: RiderId) => {
        setSave((prev) => {
          const unlocked = prev.unlockedRiders.includes(riderId)
            ? prev.unlockedRiders
            : [...prev.unlockedRiders, riderId];
          const rescued = prev.rescuedRiders.includes(riderId)
            ? prev.rescuedRiders
            : [...prev.rescuedRiders, riderId];
          const unlockedSecretTruck =
            prev.unlockedSecretTruck || hasUnlockedAllCryptids(unlocked);
          const next: PlayerSave = {
            ...prev,
            unlockedRiders: unlocked,
            rescuedRiders: rescued,
            unlockedSecretTruck,
          };
          persistSave(next);
          return next;
        });
      },
      onSpendDread: (amount: number) => {
        if (amount <= 0) return;
        setSave((prev) => {
          const next: PlayerSave = {
            ...prev,
            dread: Math.max(0, prev.dread - amount),
          };
          persistSave(next);
          return next;
        });
      },
      onRunComplete: (data: RunSummaryData) => {
        setSave((prev) => {
          const next: PlayerSave = {
            ...prev,
            dread: prev.dread + data.dreadEarned,
            totalDreadEarned: prev.totalDreadEarned + data.dreadEarned,
            totalWrecked: prev.totalWrecked + data.wreckedCount,
            totalHijacked: prev.totalHijacked + data.hijackedCount,
            bestRunDread: Math.max(prev.bestRunDread, data.dreadEarned),
            bestCombo: Math.max(prev.bestCombo, data.bestCombo),
            runsCompleted: prev.runsCompleted + 1,
          };
          persistSave(next);
          return next;
        });
        setSummary(data);
        setScreen('SUMMARY');
      },
      onPauseRequest: () => {
        if (screenRef.current === 'PLAYING') {
          engineRef.current?.setScreen('PAUSED');
          setScreen('PAUSED');
        }
      },
      onToggleDock: () => {
        setDockCollapsed((prev) => !prev);
      },
      onRadioNext: () => {
        monsterRadio.nextStation();
      },
      onRadioToggle: () => {
        monsterRadio.togglePower();
      },
      onGamepadMenu: (gp: GamepadFrameState) => {
        if (
          introPhaseRef.current !== 'DONE' ||
          performance.now() < introEndedAtRef.current
        ) {
          return;
        }
        const curScreen = screenRef.current;
        const { justPressed } = gp;
        if (justPressed.radioNext) monsterRadio.nextStation();
        if (justPressed.radioToggle) monsterRadio.togglePower();

        if (curScreen === 'TITLE') {
          if (titleModalRef.current !== 'none') {
            if (justPressed.back) {
              soundEngine.playGarageClick();
              setTitleModal('none');
            }
            return;
          }
          if (justPressed.confirm || justPressed.pause) {
            menuActionsRef.current.startRun();
          } else if (justPressed.hijack) {
            soundEngine.playGarageClick();
            menuActionsRef.current.transitionScreen('GARAGE');
          } else if (justPressed.prevScare || justPressed.navLeft) {
            menuActionsRef.current.cycleQuickRider(-1);
          } else if (justPressed.nextScare || justPressed.navRight) {
            menuActionsRef.current.cycleQuickRider(1);
          }
        } else if (curScreen === 'PAUSED') {
          if (justPressed.pause || justPressed.confirm || justPressed.back) {
            soundEngine.playGarageClick();
            menuActionsRef.current.transitionScreen('PLAYING');
          } else if (justPressed.hijack) {
            menuActionsRef.current.bankAndExit();
          } else if (justPressed.signature) {
            menuActionsRef.current.startRun();
          }
        } else if (curScreen === 'GARAGE') {
          if (justPressed.back) {
            soundEngine.playGarageClick();
            menuActionsRef.current.transitionScreen('TITLE');
          } else if (justPressed.pause) {
            menuActionsRef.current.startRun();
          }
        } else if (curScreen === 'SUMMARY') {
          if (justPressed.confirm || justPressed.pause) {
            menuActionsRef.current.startRun();
          } else if (justPressed.hijack || justPressed.back) {
            soundEngine.playGarageClick();
            menuActionsRef.current.transitionScreen('GARAGE');
          }
        }
      },
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync screen changes to engine
  const transitionScreen = useCallback((next: GameScreen) => {
    setConfirmReset(false);
    setTitleModal('none');
    setScreen(next);
    engineRef.current?.setScreen(next);
  }, []);

  const handleStartRun = useCallback(() => {
    soundEngine.playGarageClick();
    monsterRadio.ensureStarted();
    setSummary(null);
    setConfirmReset(false);
    setTitleModal('none');
    setScreen('PLAYING');
    engineRef.current?.startNewRun();
  }, []);

  const handleBankAndExit = useCallback(() => {
    soundEngine.playGarageClick();
    engineRef.current?.bankAndExitRun();
  }, []);

  const cycleQuickRider = useCallback(
    (dir: -1 | 1) => {
      const cur = saveRef.current;
      const options: Array<{ type: 'truck' } | { type: 'rider'; id: RiderId }> = [];
      if (cur.unlockedSecretTruck) {
        options.push({ type: 'truck' });
      }
      for (const id of cur.unlockedRiders) {
        options.push({ type: 'rider', id });
      }
      if (options.length <= 1) return;
      const curIdx = Math.max(
        0,
        options.findIndex((o) =>
          cur.unlockedSecretTruck && cur.equipped.driveSecretTruck
            ? o.type === 'truck'
            : o.type === 'rider' && o.id === cur.equipped.rider,
        ),
      );
      const nextOpt = options[(curIdx + dir + options.length) % options.length];
      soundEngine.playGarageClick();
      updateSave((prev) => ({
        ...prev,
        equipped:
          nextOpt.type === 'truck'
            ? { ...prev.equipped, driveSecretTruck: true }
            : { ...prev.equipped, rider: nextOpt.id, driveSecretTruck: false },
      }));
    },
    [updateSave],
  );

  menuActionsRef.current = {
    startRun: handleStartRun,
    bankAndExit: handleBankAndExit,
    transitionScreen,
    cycleQuickRider,
  };

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  const performSaveReset = useCallback(() => {
    const fresh = structuredClone(DEFAULT_SAVE);
    persistSave(fresh);
    setSave(fresh);
    setConfirmReset(false);
    setTitleModal('none');
    transitionScreen('TITLE');
  }, [transitionScreen]);

  const handleResetSave = useCallback(() => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    performSaveReset();
  }, [confirmReset, performSaveReset]);

  // Global keyboard shortcuts (Enter/Space on Title, H to toggle dock, Esc to resume)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        introPhaseRef.current !== 'DONE' ||
        performance.now() < introEndedAtRef.current
      ) {
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === 'KeyR') {
        e.preventDefault();
        monsterRadio.nextStation();
        return;
      }
      if (e.code === 'KeyM') {
        e.preventDefault();
        monsterRadio.togglePower();
        return;
      }

      if (screenRef.current === 'TITLE') {
        if (titleModalRef.current !== 'none') {
          if (e.code === 'Escape') {
            e.preventDefault();
            soundEngine.playGarageClick();
            setTitleModal('none');
          }
          return;
        }
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          handleStartRun();
        }
      } else if (screenRef.current === 'PLAYING') {
        if (e.code === 'KeyH') {
          setDockCollapsed((prev) => !prev);
        }
      } else if (screenRef.current === 'PAUSED') {
        if (e.code === 'Escape') {
          e.preventDefault();
          transitionScreen('PLAYING');
        }
      } else if (screenRef.current === 'GARAGE') {
        if (e.code === 'Escape') {
          e.preventDefault();
          transitionScreen('TITLE');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartRun, transitionScreen]);

  const activeRider = useMemo(
    () => getRider(save.equipped.rider),
    [save.equipped.rider],
  );
  const activeBike = useMemo(
    () => getBike(save.equipped.bike),
    [save.equipped.bike],
  );
  const drivingSecretTruck = Boolean(
    save.unlockedSecretTruck && save.equipped.driveSecretTruck,
  );
  const affordableCount = useMemo(() => countAffordableUpgrades(save), [save]);
  const quickSwitchRiders = useMemo(
    () => save.unlockedRiders.slice(0, 6).map((id) => getRider(id)),
    [save.unlockedRiders],
  );
  const gpGlyphs = useMemo(
    () => (controllerInfo.connected ? getControllerGlyphs(controllerInfo.brand) : null),
    [controllerInfo.connected, controllerInfo.brand],
  );

  return (
    <div className="relative w-screen h-dvh overflow-hidden bg-[#0b0e18] text-[#f4efe6] select-none">
      {/* Isolated WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 z-0 touch-none" />

      {/* TITLE OVERLAY (No backdrop blur, open center/right to show live 3D monster on motorcycle) */}
      {screen === 'TITLE' && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-8 pointer-events-none">
          {/* Top Bar */}
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
            {/* Bespoke SVG Title Lockup */}
            <div className="w-full sm:max-w-lg pointer-events-auto">
              <div className="font-mono text-[9px] sm:text-[11px] font-bold tracking-[0.11em] sm:tracking-[0.22em] uppercase text-[#ff7a29] leading-tight">
                Out of Lines Press · 3D Midnight Highway Chase
              </div>
              <svg
                viewBox="0 0 560 108"
                className="w-full max-w-[310px] sm:max-w-[460px] h-auto mt-1 drop-shadow-[0_4px_0_rgba(8,10,16,0.95)]"
                role="heading"
                aria-level={1}
                aria-label="Cryptids and Chrome: Halloween is Every Day"
              >
                <defs>
                  <linearGradient id="chromeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff8ec" />
                    <stop offset="48%" stopColor="#ff9b54" />
                    <stop offset="100%" stopColor="#ff4d12" />
                  </linearGradient>
                </defs>
                <text
                  x="0"
                  y="62"
                  fill="url(#chromeGrad)"
                  stroke="#0b0e18"
                  strokeWidth="7"
                  paintOrder="stroke"
                  fontFamily="Big Shoulders Display, sans-serif"
                  fontWeight="800"
                  fontSize="72"
                  letterSpacing="2"
                >
                  CRYPTIDS &amp; CHROME
                </text>
                <rect x="2" y="74" width="420" height="3" fill="#8cff2e" />
                <text
                  x="2"
                  y="99"
                  fill="#f4efe6"
                  stroke="#0b0e18"
                  strokeWidth="4"
                  paintOrder="stroke"
                  fontFamily="Big Shoulders Display, sans-serif"
                  fontWeight="700"
                  fontSize="26"
                  letterSpacing="5.5"
                >
                  HALLOWEEN IS EVERY DAY
                </text>
              </svg>
            </div>

            {/* Right Stats + Monster Radio + Mute */}
            <div className="pointer-events-auto flex flex-col items-start sm:items-end gap-1.5 sm:gap-2 w-full sm:w-auto">
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 sm:gap-2.5">
                <div className="bg-[#0e111a]/90 border-2 border-[#2a3142] px-3.5 py-2 text-right hidden sm:block">
                  <div className="font-mono text-[10px] uppercase text-[#9aa3b2]">
                    Dread Bank · Roster
                  </div>
                  <div className="font-mono text-sm font-bold tabular-nums">
                    <span className="text-[#ff7a29]">
                      {save.dread.toLocaleString()} Dread
                    </span>
                    <span className="text-[#4c566a] mx-2">·</span>
                    <span className="text-[#8cff2e]">
                      {save.unlockedRiders.length}/{RIDERS.length} Cryptids
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIntroPhase('PLAYING')}
                  className="bg-[#0e111a]/90 hover:bg-[#1a2030] border-2 border-[#2a3142] hover:border-[#ff7a29] px-2 py-1.5 sm:px-3 sm:py-2.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#d0d7e3] hover:text-[#f4efe6] flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Film className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ff7a29] shrink-0" />
                  <span>Watch Intro</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playGarageClick();
                    setTitleModal('settings');
                  }}
                  className="bg-[#0e111a]/90 hover:bg-[#1a2030] border-2 border-[#2a3142] hover:border-[#ff7a29] px-2 py-1.5 sm:px-3 sm:py-2.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#d0d7e3] hover:text-[#f4efe6] flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#ff7a29] shrink-0" />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playGarageClick();
                    setTitleModal('credits');
                  }}
                  className="bg-[#0e111a]/90 hover:bg-[#1a2030] border-2 border-[#2a3142] hover:border-[#ff7a29] px-2 py-1.5 sm:px-3 sm:py-2.5 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#d0d7e3] hover:text-[#f4efe6] flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#8cff2e] shrink-0" />
                  <span>Credits</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
                  className="bg-[#0e111a]/90 hover:bg-[#1a2030] border-2 border-[#2a3142] hover:border-[#8cff2e] p-1.5 sm:p-2.5 transition-colors cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-[#9aa3b2]" />
                  ) : (
                    <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#f4efe6]" />
                  )}
                </button>
              </div>
              <MonsterRadioWidget variant="title" />
              {controllerInfo.connected && (
                <div className="bg-[#0e111a]/92 border-2 border-[#8cff2e]/80 px-3 py-1.5 flex items-center gap-2 shadow-lg">
                  <Gamepad2 className="w-4 h-4 text-[#8cff2e] shrink-0" />
                  <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#8cff2e]">
                    {controllerInfo.label}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Left-Anchored Starter Switcher & Primary CTA */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-2.5 sm:gap-4">
            <div className="pointer-events-auto w-full sm:max-w-md space-y-2 sm:space-y-3">
              {/* Current Cryptid or Secret Monster Truck Preview Card */}
              <div className="bg-[#0e111a]/92 border-2 border-[#2b3346] p-2.5 sm:p-3 flex items-center gap-2.5 sm:gap-3.5 shadow-xl">
                {drivingSecretTruck ? (
                  <>
                    <MonsterTruckArtwork className="w-20 h-16 sm:w-24 sm:h-20 shrink-0 border-2 border-[#ff7a29]" />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#ffd166]">
                        100% Completion Reward · Ready to Drive
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-extrabold tracking-wide uppercase text-[#f4efe6] leading-tight">
                        {SECRET_MONSTER_TRUCK.name}
                      </div>
                      <div className="text-xs text-[#b8c1d1] leading-snug whitespace-normal sm:truncate">
                        Signature [Q]: {SECRET_MONSTER_TRUCK.signatureName}
                      </div>
                      <div className="text-[11px] text-[#ff9f54] leading-snug whitespace-normal sm:truncate">
                        Invincible · Shoves traffic &amp; obstacles aside
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <MonsterArtwork
                      rider={activeRider}
                      className="w-16 h-20 sm:w-20 sm:h-20 shrink-0 border-2 border-[#39435a]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#8cff2e]">
                        Ready to Ride · {activeBike.name}
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-extrabold tracking-wide uppercase text-[#f4efe6] leading-tight">
                        {activeRider.name}
                      </div>
                      <div className="text-xs text-[#b8c1d1] leading-snug whitespace-normal sm:truncate">
                        Signature [Q]: {activeRider.signatureName}
                      </div>
                      <div className="text-[11px] text-[#8f99ad] leading-snug whitespace-normal sm:truncate">
                        Passive: {activeRider.passiveName}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Quick Switcher for Unlocked Starters & Secret Monster Truck */}
              <div className="flex flex-wrap items-center gap-1.5">
                {save.unlockedSecretTruck && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playGarageClick();
                      updateSave((prev) => ({
                        ...prev,
                        equipped: { ...prev.equipped, driveSecretTruck: true },
                      }));
                    }}
                    className={`px-2.5 py-1 text-xs font-display tracking-wider uppercase font-bold border-2 flex items-center gap-1 transition-colors cursor-pointer ${
                      drivingSecretTruck
                        ? 'bg-[#ff7a29] text-[#0b0e18] border-[#ffd166]'
                        : 'bg-[#1a1410]/95 text-[#ffd166] border-[#ff7a29] hover:bg-[#2a1d12]'
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5 shrink-0" />
                    <span>{SECRET_MONSTER_TRUCK.name}</span>
                  </button>
                )}
                {quickSwitchRiders.map((r) => {
                  const active = !drivingSecretTruck && r.id === save.equipped.rider;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playGarageClick();
                        updateSave((prev) => ({
                          ...prev,
                          equipped: {
                            ...prev.equipped,
                            rider: r.id,
                            driveSecretTruck: false,
                          },
                        }));
                      }}
                      className={`px-2.5 py-1 text-xs font-display tracking-wider uppercase font-bold border-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#8cff2e] text-[#0b0e18] border-[#8cff2e]'
                          : 'bg-[#0e111a]/90 text-[#d0d7e3] border-[#2d3548] hover:border-[#ff7a29]'
                      }`}
                    >
                      {r.name}
                    </button>
                  );
                })}
                {save.unlockedRiders.length > 6 && (
                  <button
                    type="button"
                    onClick={() => transitionScreen('GARAGE')}
                    className="px-2.5 py-1 text-xs font-mono text-[#ff7a29] bg-[#0e111a]/90 border border-[#2d3548] hover:border-[#ff7a29] cursor-pointer"
                  >
                    +{save.unlockedRiders.length - 6} more
                  </button>
                )}
              </div>

              {/* Primary Buttons */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <button
                  type="button"
                  onClick={handleStartRun}
                  className="bg-[#ff5412] hover:bg-[#ff6d33] text-[#0c0e14] font-display text-xl sm:text-2xl font-extrabold tracking-wider uppercase px-4 py-2 sm:px-7 sm:py-3 flex items-center gap-2 border-2 border-[#ffb08a] shadow-lg transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                  <span>Hit the Highway</span>
                  {gpGlyphs && (
                    <span className="font-mono text-xs font-extrabold bg-[#0c0e14] text-[#ffb08a] px-1.5 py-0.5">
                      {gpGlyphs.confirm}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playGarageClick();
                    transitionScreen('GARAGE');
                  }}
                  className="bg-[#121622]/95 hover:bg-[#1c2336] text-[#f4efe6] font-display text-lg sm:text-xl font-bold tracking-wider uppercase px-3.5 py-2 sm:px-5 sm:py-3 flex items-center gap-2 border-2 border-[#343e56] hover:border-[#ff7a29] transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4 text-[#ff7a29]" />
                  <span>Garage &amp; {RIDERS.length} Monsters</span>
                  {gpGlyphs && (
                    <span className="font-mono text-xs font-bold bg-[#0b0e16] text-[#ff7a29] border border-[#343e56] px-1.5 py-0.5">
                      {gpGlyphs.hijack}
                    </span>
                  )}
                  {affordableCount > 0 && (
                    <span className="font-mono text-[10px] sm:text-[11px] font-bold bg-[#8cff2e] text-[#0b0e18] px-1.5 sm:px-2 py-0.5">
                      {affordableCount}{' '}
                      {affordableCount === 1 ? 'Upgrade Ready' : 'Upgrades Ready'}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Bottom Right Compact Control Strip */}
            <div className="bg-[#0e111a]/90 border border-[#2a3142] px-2.5 py-1.5 sm:px-3.5 sm:py-2 text-[10px] sm:text-[11px] font-mono text-[#b4bdce] max-w-xl leading-snug">
              {gpGlyphs
                ? `L-Stick / D-Pad Steer · ${gpGlyphs.gas} Gas · ${gpGlyphs.brake} Brake · ${gpGlyphs.scare} Scare · ${gpGlyphs.prevScare}/${gpGlyphs.nextScare} Switch Scare · ${gpGlyphs.signature} Signature · ${gpGlyphs.hijack} Hijack / Rescue · ${gpGlyphs.nitro} Nitro · ${gpGlyphs.pause} Pause`
                : 'Drag Road / A-D / L-Stick Steer · W-S / R2-L2 Speed · Space / ✕ Scare · Q / □ Signature · F / △ Hijack · Shift / ○ Nitro · PS & Gamepad Ready'}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE HIGHWAY HUD */}
      {screen === 'PLAYING' && hud && (
        <HudOverlay
          hud={hud}
          muted={muted}
          dockCollapsed={dockCollapsed}
          controllerBrand={controllerInfo.connected ? controllerInfo.brand : null}
          onToggleDock={() => setDockCollapsed((p) => !p)}
          onToggleMute={handleToggleMute}
          onPause={() => transitionScreen('PAUSED')}
          onSelectScare={(id: ScareMechanicId) =>
            engineRef.current?.selectAndTriggerScare(id)
          }
          onTriggerSignature={() => engineRef.current?.triggerSignaturePower()}
          onTriggerLeapOrHijack={() => engineRef.current?.triggerLeapOrHijack()}
          onTriggerNitro={() => engineRef.current?.triggerNitro()}
          onSpendDreadAction={(action: DreadSpendId) =>
            engineRef.current?.spendDreadOn(action)
          }
          onTouchInput={(control: TouchControlId, active: boolean) =>
            engineRef.current?.setTouchInput(control, active)
          }
        />
      )}

      {/* LIVE 3D GARAGE & 51-MONSTER ROSTER */}
      {screen === 'GARAGE' && (
        <GarageModal
          save={save}
          onUpdateSave={updateSave}
          onClose={() => transitionScreen('TITLE')}
          onPlayNow={handleStartRun}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'PAUSED' && (
        <div className="fixed inset-0 z-30 bg-[#080a12]/80 flex items-center justify-center p-4">
          <div className="ink-panel w-full max-w-sm p-5 space-y-3.5 max-h-[92dvh] overflow-y-auto ink-scroll">
            <div className="text-center">
              <div className="font-mono text-xs uppercase tracking-widest text-[#ff7a29]">
                Highway Paused
              </div>
              <h2 className="font-display text-4xl font-extrabold uppercase tracking-wide text-[#f4efe6] mt-0.5">
                {drivingSecretTruck ? SECRET_MONSTER_TRUCK.name : activeRider.name}
              </h2>
              {hud && (
                <div className="mt-1 font-mono text-xs text-[#9aa3b2] tabular-nums">
                  Current Haul: +{hud.dreadThisRun.toLocaleString()} Dread ·{' '}
                  {hud.wreckedCount} Wrecks · {hud.hijackedCount} Hijacks
                </div>
              )}
            </div>

            <MonsterRadioWidget variant="modal" />

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => transitionScreen('PLAYING')}
                className="w-full py-2.5 bg-[#8cff2e] hover:bg-[#a6ff59] text-[#0c0e14] font-display text-xl font-extrabold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Resume Chase</span>
                {gpGlyphs && (
                  <span className="font-mono text-xs bg-[#0c0e14] text-[#8cff2e] px-1.5 py-0.5">
                    {gpGlyphs.confirm}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleBankAndExit}
                className="w-full py-2.5 bg-[#ff7a29] hover:bg-[#ff944d] text-[#0c0e14] font-display text-xl font-extrabold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Bank Haul &amp; End Run</span>
                {gpGlyphs && (
                  <span className="font-mono text-xs bg-[#0c0e14] text-[#ff7a29] px-1.5 py-0.5">
                    {gpGlyphs.hijack}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleStartRun}
                className="w-full py-2 bg-[#1a2030] hover:bg-[#242c42] border border-[#343d54] text-[#f4efe6] font-display text-lg font-bold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Highway Run</span>
                {gpGlyphs && (
                  <span className="font-mono text-xs bg-[#0b0e16] text-[#d0d7e3] border border-[#343d54] px-1.5 py-0.5">
                    {gpGlyphs.signature}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                className="w-full py-2 bg-[#141824] hover:bg-[#1e2436] border border-[#2d3548] text-[#c9d0dc] text-xs font-mono uppercase flex items-center justify-center gap-2 cursor-pointer"
              >
                {muted ? (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Sound: Muted (Click to Unmute)</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>Sound: On (Click to Mute)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetSave}
                className="w-full py-1.5 text-xs font-mono text-[#ff6b81] hover:text-[#ff99a8] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {confirmReset
                    ? 'Click Again to Confirm Full Progress Reset'
                    : 'Reset Save Progress'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RUN RESULTS CARD MODAL */}
      {screen === 'SUMMARY' && summary && (
        <RunResultsCard
          summary={summary}
          save={save}
          activeRider={activeRider}
          activeBike={activeBike}
          affordableCount={affordableCount}
          gpGlyphs={gpGlyphs}
          onOpenGarage={() => {
            soundEngine.playGarageClick();
            transitionScreen('GARAGE');
          }}
          onPlayAgain={handleStartRun}
          onBackToTitle={() => {
            soundEngine.playGarageClick();
            setSummary(null);
            transitionScreen('TITLE');
          }}
        />
      )}

      {/* TITLE SCREEN SETTINGS & CREDITS MODALS */}
      {screen === 'TITLE' && titleModal === 'settings' && (
        <SettingsModal
          muted={muted}
          onToggleMute={handleToggleMute}
          onResetSaveConfirmed={performSaveReset}
          onClose={() => setTitleModal('none')}
        />
      )}
      {screen === 'TITLE' && titleModal === 'credits' && (
        <CreditsModal onClose={() => setTitleModal('none')} />
      )}

      {/* 100% ROSTER COMPLETION CELEBRATION BANNER (BIGFOOT'S MONSTER TRUCK) */}
      {showTruckUnlockBanner && (
        <div className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,660px)] px-2">
          <div className="pointer-events-auto bg-[#120e0b]/96 border-2 border-[#ffd166] shadow-[0_12px_40px_rgba(0,0,0,0.85)] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3.5">
            <MonsterTruckArtwork className="w-full sm:w-32 h-24 sm:h-20 shrink-0 border-2 border-[#ff7a29]" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#ffd166]">
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>100% Completion Reward Unlocked</span>
              </div>
              <div className="mt-1 font-display text-xl sm:text-2xl font-extrabold tracking-wide uppercase text-[#f4efe6] leading-tight">
                {SECRET_MONSTER_TRUCK.celebrationMessage}
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {screen !== 'PLAYING' && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playGarageClick();
                      updateSave((prev) => ({
                        ...prev,
                        equipped: { ...prev.equipped, driveSecretTruck: true },
                      }));
                      setShowTruckUnlockBanner(false);
                    }}
                    className="bg-[#ff7a29] hover:bg-[#ff944d] text-[#0c0e14] font-display text-sm font-extrabold tracking-wider uppercase px-3.5 py-1.5 transition-colors cursor-pointer"
                  >
                    Equip Truck
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowTruckUnlockBanner(false)}
                  className="bg-[#1b2030] hover:bg-[#262d42] border border-[#3a455e] text-[#f4efe6] font-mono text-xs uppercase px-3 py-1.5 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowTruckUnlockBanner(false)}
              aria-label="Dismiss Celebration"
              className="hidden sm:flex self-start bg-[#1b2030] hover:bg-[#262d42] border border-[#343d54] text-[#f4efe6] p-1.5 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* PRE-TITLE INTRO MOVIE OVERLAY */}
      <IntroMovieOverlay
        phase={introPhase}
        onStartPlayback={() => setIntroPhase('PLAYING')}
        onFinish={() => {
          introEndedAtRef.current = performance.now() + 300;
          setIntroPhase('DONE');
        }}
      />
    </div>
  );
}
