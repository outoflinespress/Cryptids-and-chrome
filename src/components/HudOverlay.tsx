import {
  useCallback,
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Flame,
  Lock,
  Pause,
  ShieldAlert,
  Truck,
  Volume2,
  VolumeX,
  Zap,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Bike,
  Car,
  Star,
  ArrowLeft,
  ArrowRight,
  Signpost,
  Shield,
  Unlock,
} from 'lucide-react';
import type { TouchControlId } from '../game/engine3d';
import { getControllerGlyphs, type ControllerBrand } from '../game/gamepad';
import {
  DREAD_SPEND_COSTS,
  DreadSpendId,
  HudSnapshot,
  ScareMechanicId,
} from '../game/types';
import { MonsterRadioWidget } from './MonsterRadioWidget';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  dockCollapsed: boolean;
  controllerBrand: ControllerBrand | null;
  onToggleDock: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onSelectScare: (id: ScareMechanicId) => void;
  onTriggerSignature: () => void;
  onTriggerLeapOrHijack: () => void;
  onTriggerNitro: () => void;
  onSpendDreadAction: (action: DreadSpendId) => void;
  onTouchInput: (control: TouchControlId, active: boolean) => void;
}

export function HudOverlay({
  hud,
  muted,
  dockCollapsed,
  controllerBrand,
  onToggleDock,
  onToggleMute,
  onPause,
  onSelectScare,
  onTriggerSignature,
  onTriggerLeapOrHijack,
  onTriggerNitro,
  onSpendDreadAction,
  onTouchInput,
}: HudOverlayProps) {
  const gpGlyphs = controllerBrand ? getControllerGlyphs(controllerBrand) : null;
  const [activeTouch, setActiveTouch] = useState<Record<TouchControlId, boolean>>({
    left: false,
    right: false,
    throttle: false,
    brake: false,
  });

  const setControl = useCallback(
    (control: TouchControlId, active: boolean) => {
      onTouchInput(control, active);
      setActiveTouch((prev) =>
        prev[control] === active ? prev : { ...prev, [control]: active },
      );
    },
    [onTouchInput],
  );

  // Always release any held touch inputs if HUD unmounts (e.g. pause / run end)
  useEffect(() => {
    return () => {
      onTouchInput('left', false);
      onTouchInput('right', false);
      onTouchInput('throttle', false);
      onTouchInput('brake', false);
    };
  }, [onTouchInput]);

  const bindHoldButton = (control: TouchControlId) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failures
      }
      setControl(control, true);
    },
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setControl(control, false);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setControl(control, false);
    },
    onLostPointerCapture: () => {
      setControl(control, false);
    },
    onContextMenu: (e: ReactMouseEvent<HTMLButtonElement>) => {
      e.preventDefault();
    },
  });

  const isOnFoot = hud.controlMode === 'on_foot';
  const isStolen = hud.controlMode.startsWith('stolen_');

  const hijackCooling = hud.hijackCooldownSec > 0.05;
  const hijackSecs = Math.ceil(hud.hijackCooldownSec);

  // Contextual [F] button label & accent
  let leapActionTitle = 'Leap On Foot';
  let leapActionSub = hijackCooling
    ? `Hijack ready in ${hijackSecs}s`
    : 'Vulnerable · 2.2× Scare';
  let leapAccent = '#f4efe6';
  let leapHighlighted = false;

  if (hud.captiveTruck?.canLeapToBreak) {
    leapActionTitle = 'Break Cage';
    leapActionSub = `Free ${hud.captiveTruck.riderName}`;
    leapAccent = '#8cff2e';
    leapHighlighted = true;
  } else if (hud.hijackTargetLabel) {
    leapActionTitle = hud.hijackTargetLabel;
    leapActionSub = 'Steal Vehicle!';
    leapAccent = '#ff7a29';
    leapHighlighted = true;
  } else if (isOnFoot) {
    leapActionTitle = 'Recall Bike';
    leapActionSub = hijackCooling
      ? `Bike Ready · Hijack ${hijackSecs}s`
      : 'Vault Back On Chrome';
    leapAccent = '#8cff2e';
    leapHighlighted = true;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-1.5 sm:p-4">
      {/* Crimson Impact Flash Vignette on Taking Damage */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-30 border-[6px] border-[#ff2a54] shadow-[inset_0_0_90px_rgba(255,42,84,0.85)]"
          style={{
            opacity: Math.min(1, hud.damageFlash * 0.72),
            backgroundColor: 'rgba(255, 42, 84, 0.14)',
          }}
        />
      )}

      {/* Atmospheric Flash Vignette When Taking an Off-Ramp onto a Brand-New Road */}
      {hud.biomeTransitionFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0 z-30 border-[6px]"
          style={{
            opacity: Math.min(1, hud.biomeTransitionFlash * 0.65),
            borderColor: hud.biomeTransitionColor,
            backgroundColor: `${hud.biomeTransitionColor}22`,
            boxShadow: `inset 0 0 120px ${hud.biomeTransitionColor}`,
          }}
        />
      )}

      {/* TOP PERIMETER BAR */}
      <div className="relative z-20 flex items-start justify-between gap-1 sm:gap-3 w-full max-w-full">
        {/* TOP-LEFT: Dread, Combo, Wreck/Hijack Telemetry + Monster Radio Tuner */}
        <div className="flex flex-col items-start gap-1 sm:gap-1.5 min-w-0 flex-1 max-w-[44vw] sm:flex-none sm:max-w-none sm:shrink-0">
          <div className="bg-[#0e111a]/90 border-2 border-[#2a3142] px-2 py-1.5 sm:px-3.5 sm:py-2.5 w-full sm:w-auto sm:min-w-[205px] shadow-lg">
            <div className="flex items-baseline justify-between gap-1 sm:gap-4">
              <div className="flex items-center gap-1 min-w-0">
                <span className="font-display text-[10px] sm:text-xs tracking-widest uppercase text-[#9aa3b2]">
                  Dread
                </span>
                {hud.nearMissMultiplier > 1 && (
                  <span className="font-mono text-[9px] sm:text-[10px] font-bold px-1 bg-[#0c2336] border border-[#38bdf8] text-[#7dd3fc] tabular-nums">
                    ×{hud.nearMissMultiplier.toFixed(2)}
                  </span>
                )}
              </div>
              <span className="font-mono text-sm sm:text-xl font-bold text-[#ff7a29] tabular-nums shrink-0">
                +{hud.dreadThisRun.toLocaleString()}
              </span>
            </div>

            <div className="mt-0.5 sm:mt-1 flex items-center gap-1 sm:gap-2 text-[9px] sm:text-[11px] font-mono text-[#c9d0dc] tabular-nums">
              <span>{hud.wreckedCount}W</span>
              <span className="text-[#4c566a]">·</span>
              <span>{hud.hijackedCount}H</span>
              <span className="text-[#4c566a]">·</span>
              <span>{hud.distanceMiles.toFixed(1)}mi</span>
            </div>

            <div className="mt-1 pt-1 border-t border-[#232a3a] flex items-center gap-1 sm:gap-1.5 text-[9px] sm:text-[10px] font-mono uppercase tracking-wider truncate max-w-full sm:max-w-[200px]">
              <Signpost
                className="w-3 h-3 shrink-0"
                style={{ color: hud.currentRoadColor }}
              />
              <span
                className="font-bold truncate"
                style={{ color: hud.currentRoadColor }}
              >
                {hud.currentRoadName}
              </span>
              <span className="text-[#6b7280] hidden sm:inline">·</span>
              <span className="text-[#9aa3b2] truncate hidden sm:inline">
                {hud.currentZoneName}
              </span>
            </div>

            {/* NEAR-MISS STREAK & DREAD MULTIPLIER */}
            <div className="mt-1 pt-1 border-t border-[#232a3a] flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0 text-[9px] sm:text-[11px] font-mono tabular-nums">
              <span
                className={
                  hud.nearMissStreak >= 10
                    ? 'font-bold text-[#ffd166]'
                    : hud.nearMissStreak >= 5
                      ? 'font-bold text-[#8cff2e]'
                      : hud.nearMissStreak > 0
                        ? 'font-bold text-[#38bdf8]'
                        : 'text-[#6e778a]'
                }
              >
                NEAR MISS {hud.nearMissStreak}×
              </span>
              <span
                className={
                  hud.nearMissMultiplier > 1
                    ? 'font-bold text-[#7dd3fc]'
                    : 'text-[#6e778a]'
                }
              >
                ×{hud.nearMissMultiplier.toFixed(2)} DREAD
              </span>
            </div>

            {hud.combo > 1 && (
              <div className="mt-1.5 sm:mt-2 pt-1 sm:pt-1.5 border-t border-[#262c3b]">
                <div className="flex items-center justify-between text-[10px] sm:text-xs font-mono">
                  <span className="font-bold text-[#8cff2e] tracking-wide">
                    {hud.combo}× COMBO
                  </span>
                  <span className="text-[#9aa3b2] tabular-nums hidden sm:inline">
                    Best {hud.bestCombo}×
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full bg-[#1a1f2c] overflow-hidden">
                  <div
                    className="h-full bg-[#8cff2e] transition-[width] duration-75"
                    style={{ width: `${Math.round(hud.comboTimerFrac * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {hud.rescuedThisRun.length > 0 && (
              <div className="mt-1 text-[10px] sm:text-[11px] font-mono text-[#8cff2e]">
                {hud.rescuedThisRun.length} Rescued
              </div>
            )}
          </div>

          <MonsterRadioWidget variant="hud" />
        </div>

        {/* TOP-CENTER: Boss Chase Warning Banner, Captive Truck Alert OR Status Toast */}
        <div className="flex-1 hidden md:flex flex-col items-center max-w-md mx-auto">
          {hud.bossChase && (
            <div className="mb-2 w-full bg-[#24060d]/95 border-2 border-[#ff2a54] px-3.5 py-2 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Flame className="w-4 h-4 text-[#ff2a54] shrink-0" />
                  <span className="font-display text-lg font-extrabold tracking-wider uppercase text-[#ffd166] truncate">
                    BOSS CHASE · {hud.bossChase.name} AHEAD
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#ff8fa3] tabular-nums shrink-0">
                  {hud.bossChase.distanceAhead}m · {hud.bossChase.timeRemainingSec}s
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="font-mono text-[10px] font-bold uppercase text-[#ffd6dc] shrink-0">
                  {hud.bossChase.alreadyUnlocked
                    ? 'Catch for Boss Bounty'
                    : 'Catch It To Unlock!'}
                </span>
                <div className="flex-1 h-2 bg-[#140408] border border-[#6e1427]">
                  <div
                    className="h-full bg-[#ff2a54] transition-[width] duration-100"
                    style={{ width: `${Math.round(hud.bossChase.timeRemainingFrac * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {hud.captiveTruck ? (
            <div
              className="w-full bg-[#121622]/95 border-2 px-3.5 py-2 shadow-lg"
              style={{
                borderColor: hud.captiveTruck.canLeapToBreak ? '#8cff2e' : '#ff7a29',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Truck className="w-4 h-4 text-[#ff7a29] shrink-0" />
                  <span className="font-display text-base tracking-wide uppercase text-[#f4efe6] truncate">
                    Captive: {hud.captiveTruck.riderName}
                  </span>
                  <span className="font-mono text-[11px] text-[#9aa3b2] shrink-0">
                    {hud.captiveTruck.poolNumber}
                  </span>
                </div>
                <span className="font-mono text-xs text-[#ffd166] tabular-nums shrink-0">
                  {hud.captiveTruck.distanceAhead >= 0
                    ? `${hud.captiveTruck.distanceAhead}m ahead`
                    : `${Math.abs(hud.captiveTruck.distanceAhead)}m behind`}
                </span>
              </div>

              {/* Cage Lock HP Bar */}
              <div className="mt-1.5 flex items-center gap-2">
                <span className="font-mono text-[10px] uppercase text-[#9aa3b2] shrink-0">
                  Cage Lock
                </span>
                <div className="flex-1 h-2 bg-[#1c2231] border border-[#323a4d]">
                  <div
                    className="h-full transition-[width] duration-100"
                    style={{
                      width: `${Math.round(hud.captiveTruck.hpFrac * 100)}%`,
                      backgroundColor:
                        hud.captiveTruck.hpFrac < 0.35 ? '#8cff2e' : '#ff7a29',
                    }}
                  />
                </div>
                {hud.captiveTruck.canLeapToBreak && (
                  <span className="font-mono text-[11px] font-bold text-[#8cff2e] shrink-0">
                    {gpGlyphs ? `PRESS ${gpGlyphs.hijack}` : 'TAP [F]'}
                  </span>
                )}
              </div>
            </div>
          ) : hud.statusToast ? (
            <div className="bg-[#0e111a]/90 border border-[#343c50] px-4 py-1.5 text-center shadow-md">
              <span className="text-xs font-medium text-[#f4efe6] tracking-wide">
                {hud.statusToast}
              </span>
            </div>
          ) : null}

          {hud.offRampAhead && (
            <div
              className="mt-2 w-full bg-[#06291a]/95 border-2 px-3.5 py-2 shadow-xl"
              style={{
                borderColor: hud.offRampAhead.aligned
                  ? '#8cff2e'
                  : hud.offRampAhead.targetColor,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {hud.offRampAhead.side < 0 ? (
                    <ArrowLeft
                      className="w-4 h-4 shrink-0"
                      style={{ color: hud.offRampAhead.targetColor }}
                    />
                  ) : (
                    <ArrowRight
                      className="w-4 h-4 shrink-0"
                      style={{ color: hud.offRampAhead.targetColor }}
                    />
                  )}
                  <span className="font-display text-base font-extrabold tracking-wider uppercase text-white truncate">
                    {hud.offRampAhead.side < 0 ? 'OFF-RAMP LEFT' : 'OFF-RAMP RIGHT'} ·{' '}
                    {hud.offRampAhead.targetRoadName}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-[#ffd166] tabular-nums shrink-0">
                  {hud.offRampAhead.distanceAhead}m
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] font-mono uppercase">
                <span style={{ color: hud.offRampAhead.targetColor }}>
                  {hud.offRampAhead.targetZoneName}
                </span>
                <span
                  className={
                    hud.offRampAhead.aligned
                      ? 'font-bold text-[#8cff2e]'
                      : 'text-[#d1fae5]'
                  }
                >
                  {hud.offRampAhead.aligned
                    ? 'LINED UP — HOLD LANE TO EXIT!'
                    : hud.offRampAhead.side < 0
                      ? 'STEER LEFT TO TAKE EXIT'
                      : 'STEER RIGHT TO TAKE EXIT'}
                </span>
              </div>
            </div>
          )}

          {hud.inSpotlightWarning && (
            <div className="mt-2 bg-[#361116]/95 border-2 border-[#ff3b5c] px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
              <ShieldAlert className="w-4 h-4 text-[#ff3b5c] shrink-0" />
              <span className="font-mono text-xs font-bold tracking-wider uppercase text-[#ffd6dc]">
                Skeptic Spotlight Lock — Swerve or Shatter Shield!
              </span>
            </div>
          )}

          {hud.inDarkness && (
            <div className="mt-1.5 bg-[#121024]/90 border border-[#7c5cff] px-3 py-0.5 text-[11px] font-mono text-[#c5b5ff]">
              Blackout Zone Active · Night Ambush Boost
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Integrity, MPH, Vehicle Mode, Wanted Stars, Audio & Prominent Pause */}
        <div className="flex items-start gap-1 sm:gap-2 min-w-0 shrink-0">
          <div className="flex flex-col items-end gap-1 sm:gap-1.5 min-w-0 max-w-[38vw] sm:max-w-none">
            <div
              className={`bg-[#0e111a]/90 border-2 px-2 py-1.5 sm:px-3.5 sm:py-2.5 w-full sm:w-auto sm:min-w-[205px] shadow-lg transition-colors ${
                hud.damageFlash > 0.12
                  ? 'border-[#ff2a54] bg-[#2a0c16]/95'
                  : hud.hp <= 1
                    ? 'border-[#ff2a54]/80'
                    : 'border-[#2a3142]'
              }`}
            >
              {/* Integrity / Health Plates */}
              <div className="flex items-center justify-between gap-1 sm:gap-3">
                <span
                  className={`font-mono text-[9px] sm:text-xs font-bold tracking-wider uppercase tabular-nums shrink-0 ${
                    hud.drivingSecretTruck
                      ? 'text-[#ffd166]'
                      : hud.damageFlash > 0.12 || hud.hp <= 1
                        ? 'text-[#ff2a54]'
                        : 'text-[#9aa3b2]'
                  }`}
                >
                  {hud.drivingSecretTruck ? 'INVINCIBLE' : `HP ${hud.hp}/${hud.maxHp}`}
                </span>
                <div className="flex items-center gap-0.5 sm:gap-1">
                  {Array.from({ length: hud.maxHp }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-2 w-2.5 sm:h-2.5 sm:w-5 border ${
                        hud.drivingSecretTruck
                          ? 'bg-[#ff7a29] border-[#ffd166]'
                          : i < hud.hp
                            ? hud.hp <= 1
                              ? 'bg-[#ff2a54] border-[#ff8fa3]'
                              : isOnFoot
                                ? 'bg-[#ffd166] border-[#fff1b8]'
                                : 'bg-[#ff5412] border-[#ffa07a]'
                            : 'bg-[#1a1f2c] border-[#2e3547]'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {hud.crashShieldActive && !hud.drivingSecretTruck && (
                <div className="mt-1 flex items-center justify-between gap-1 bg-[#0c2336] border border-[#38bdf8] px-1.5 py-0.5 text-[9px] sm:text-[10px] font-mono font-bold uppercase text-[#7dd3fc]">
                  <span className="flex items-center gap-1 truncate">
                    <Shield className="w-3 h-3 text-[#38bdf8] shrink-0" />
                    <span className="truncate">Crash Shield Armed</span>
                  </span>
                  <span className="shrink-0">1 HIT</span>
                </div>
              )}

              {/* Speed & Vehicle Mode */}
              <div className="mt-1 sm:mt-1.5 flex items-baseline justify-between gap-1 sm:gap-2">
                <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-semibold min-w-0">
                  {isOnFoot ? (
                    <Footprints className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#ffd166] shrink-0" />
                  ) : isStolen ? (
                    <Car className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#ff7a29] shrink-0" />
                  ) : hud.drivingSecretTruck ? (
                    <Truck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#ffd166] shrink-0" />
                  ) : (
                    <Bike className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#8cff2e] shrink-0" />
                  )}
                  <span
                    className={`truncate ${
                      isOnFoot
                        ? 'text-[#ffd166]'
                        : isStolen || hud.drivingSecretTruck
                          ? 'text-[#ff7a29]'
                          : 'text-[#e5e9f0]'
                    }`}
                  >
                    {hud.vehicleLabel}
                  </span>
                </div>
                <div className="font-mono text-sm sm:text-lg font-bold text-[#f4efe6] tabular-nums shrink-0">
                  {hud.mph}
                  <span className="text-[8px] sm:text-[10px] font-normal text-[#9aa3b2] ml-0.5 sm:ml-1">
                    MPH
                  </span>
                </div>
              </div>

              {isOnFoot && (
                <div className="mt-0.5 text-[9px] sm:text-[10px] font-mono font-bold tracking-wider uppercase text-[#ff5c77]">
                  2× DMG · 2.2× SCARE
                </div>
              )}
            </div>

            {/* 5-STAR WANTED LEVEL & POLICE PURSUIT METER */}
            {(() => {
              const displayWantedStars =
                hud.policeChasingCount > 0
                  ? Math.min(5, hud.policeChasingCount)
                  : hud.wantedStars;
              const statusLabel =
                hud.policeChasingCount > 0
                  ? `${displayWantedStars} ${displayWantedStars === 1 ? 'COP' : 'COPS'} CHASING`
                  : displayWantedStars >= 1
                    ? `${displayWantedStars} ${displayWantedStars === 1 ? 'COP' : 'COPS'} INBOUND`
                    : 'CLEAR';
              return (
                <div
                  className={`relative overflow-hidden bg-[#0e111a]/92 border-2 px-2 py-1 sm:px-3 sm:py-1.5 w-full sm:w-auto sm:min-w-[200px] shadow-lg transition-colors ${
                    displayWantedStars >= 1
                      ? 'border-[#ff2a54]'
                      : 'border-[#2a3142]'
                  }`}
                >
                  {/* Red/Blue Police Strobe Strip when Wanted */}
                  {displayWantedStars >= 1 && (
                    <div className="absolute top-0 left-0 right-0 h-1 flex animate-pulse">
                      <div className="flex-1 bg-[#ff1e42]" />
                      <div className="flex-1 bg-[#2563eb]" />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-1 sm:gap-2">
                    <span
                      className={`font-display text-[10px] sm:text-xs font-extrabold tracking-widest uppercase shrink-0 ${
                        displayWantedStars >= 1 ? 'text-[#ff4d6d]' : 'text-[#6b7280]'
                      }`}
                    >
                      Wanted
                    </span>
                    <span
                      className={`font-mono text-[8px] sm:text-[10px] font-bold uppercase tabular-nums truncate ${
                        hud.policeChasingCount > 0
                          ? 'text-[#60a5fa]'
                          : displayWantedStars >= 1
                            ? 'text-[#ffd166]'
                            : 'text-[#5b6478]'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-0.5 sm:gap-1">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const lit = idx < displayWantedStars;
                      return (
                        <Star
                          key={idx}
                          className={`w-3.5 h-3.5 sm:w-[18px] sm:h-[18px] transition-transform ${
                            lit
                              ? displayWantedStars >= 4
                                ? 'text-[#ff2a54] fill-[#ff2a54] scale-110 drop-shadow-[0_0_6px_rgba(255,42,84,0.85)]'
                                : 'text-[#ffd166] fill-[#ffd166] scale-105 drop-shadow-[0_0_5px_rgba(255,209,102,0.7)]'
                              : 'text-[#283145] fill-[#151a26]'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Next-Star Heat Fill Bar */}
                  <div className="mt-1 h-1 w-full bg-[#1a1f2c] overflow-hidden">
                    <div
                      className="h-full transition-[width] duration-150"
                      style={{
                        width: `${Math.round(hud.wantedHeatFrac * 100)}%`,
                        backgroundColor:
                          displayWantedStars >= 4
                            ? '#ff2a54'
                            : displayWantedStars >= 1
                              ? '#3b82f6'
                              : '#ffd166',
                      }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Touch-friendly Pause & Mute at Top-Right */}
          <div className="pointer-events-auto flex flex-col gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause Game"
              title={gpGlyphs ? `Pause (${gpGlyphs.pause} / Esc)` : 'Pause (Esc)'}
              className="touch-manipulation min-w-[38px] min-h-[38px] sm:min-w-[44px] sm:min-h-[44px] bg-[#0e111a]/95 hover:bg-[#1a2030] active:bg-[#ff5412] active:text-[#0c0e14] border-2 border-[#ff7a29]/80 hover:border-[#ff7a29] text-[#f4efe6] flex items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="touch-manipulation min-w-[38px] min-h-[34px] sm:min-w-[44px] sm:min-h-[38px] bg-[#0e111a]/90 hover:bg-[#1a2030] active:bg-[#232b40] border-2 border-[#2a3142] hover:border-[#8cff2e] text-[#f4efe6] flex items-center justify-center shadow-lg transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#9aa3b2]" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE COMPACT BOSS CHASE / CAPTIVE / OFF-RAMP / WARNING BANNER (below top bar on narrow phone screens) */}
      {(hud.bossChase || hud.captiveTruck || hud.offRampAhead || hud.inSpotlightWarning) && (
        <div className="relative z-20 md:hidden mt-1.5 flex flex-col items-center gap-1">
          {hud.bossChase && (
            <div className="w-full max-w-xs bg-[#24060d]/95 border-2 border-[#ff2a54] px-2.5 py-1.5 shadow-xl">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Flame className="w-3.5 h-3.5 text-[#ff2a54] shrink-0" />
                  <span className="font-display text-sm font-extrabold uppercase text-[#ffd166] truncate">
                    BOSS: {hud.bossChase.name}
                  </span>
                </div>
                <span className="font-mono text-[10px] font-bold text-[#ff8fa3] tabular-nums shrink-0">
                  {hud.bossChase.distanceAhead}m · {hud.bossChase.timeRemainingSec}s
                </span>
              </div>
              <div className="mt-1 h-1.5 bg-[#140408] border border-[#6e1427]">
                <div
                  className="h-full bg-[#ff2a54] transition-[width] duration-100"
                  style={{ width: `${Math.round(hud.bossChase.timeRemainingFrac * 100)}%` }}
                />
              </div>
            </div>
          )}
          {hud.offRampAhead && (
            <div
              className="w-full max-w-xs bg-[#06291a]/95 border-2 px-2.5 py-1.5 shadow-lg"
              style={{
                borderColor: hud.offRampAhead.aligned
                  ? '#8cff2e'
                  : hud.offRampAhead.targetColor,
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1 min-w-0">
                  {hud.offRampAhead.side < 0 ? (
                    <ArrowLeft
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: hud.offRampAhead.targetColor }}
                    />
                  ) : (
                    <ArrowRight
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: hud.offRampAhead.targetColor }}
                    />
                  )}
                  <span className="font-display text-sm uppercase text-white truncate">
                    {hud.offRampAhead.side < 0 ? 'LEFT EXIT' : 'RIGHT EXIT'} ·{' '}
                    {hud.offRampAhead.targetRoadName}
                  </span>
                </div>
                <span className="font-mono text-[10px] font-bold text-[#ffd166] tabular-nums shrink-0">
                  {hud.offRampAhead.distanceAhead}m
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono uppercase">
                <span style={{ color: hud.offRampAhead.targetColor }}>
                  {hud.offRampAhead.targetZoneName}
                </span>
                <span className={hud.offRampAhead.aligned ? 'text-[#8cff2e] font-bold' : 'text-[#d1fae5]'}>
                  {hud.offRampAhead.aligned
                    ? 'LINED UP!'
                    : hud.offRampAhead.side < 0
                      ? 'STEER LEFT'
                      : 'STEER RIGHT'}
                </span>
              </div>
            </div>
          )}
          {hud.captiveTruck && (
            <div
              className="w-full max-w-xs bg-[#121622]/95 border-2 px-2.5 py-1.5 shadow-lg"
              style={{
                borderColor: hud.captiveTruck.canLeapToBreak ? '#8cff2e' : '#ff7a29',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Truck className="w-3.5 h-3.5 text-[#ff7a29] shrink-0" />
                  <span className="font-display text-sm uppercase text-[#f4efe6] truncate">
                    {hud.captiveTruck.riderName}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#ffd166] tabular-nums shrink-0">
                  {hud.captiveTruck.distanceAhead >= 0
                    ? `${hud.captiveTruck.distanceAhead}m`
                    : `${Math.abs(hud.captiveTruck.distanceAhead)}m back`}
                </span>
              </div>
              <div className="mt-1 h-1.5 bg-[#1c2231] border border-[#323a4d]">
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${Math.round(hud.captiveTruck.hpFrac * 100)}%`,
                    backgroundColor:
                      hud.captiveTruck.hpFrac < 0.35 ? '#8cff2e' : '#ff7a29',
                  }}
                />
              </div>
            </div>
          )}
          {hud.inSpotlightWarning && (
            <div className="bg-[#361116]/95 border border-[#ff3b5c] px-2.5 py-1 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#ff3b5c] shrink-0" />
              <span className="font-mono text-[10px] font-bold uppercase text-[#ffd6dc]">
                Spotlight Lock — Swerve!
              </span>
            </div>
          )}
        </div>
      )}

      {/* QUEUED CENTER-SCREEN ANNOUNCEMENT (one at a time, safely below top HUD & Integrity bar) */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {hud.callouts[0] &&
          (() => {
            const c = hud.callouts[0];
            const progress = Math.min(1, c.age / 1.0);
            const opacity =
              progress < 0.1
                ? progress / 0.1
                : progress < 0.78
                  ? 1
                  : Math.max(0, 1 - (progress - 0.78) / 0.22);
            const liftPx = progress * 10;
            return (
              <div
                key={c.id}
                className="absolute left-1/2 w-full max-w-[min(86vw,480px)] px-3 text-center"
                style={{
                  top: 'max(140px, 36%)',
                  opacity,
                  transform: `translate(-50%, ${-liftPx}px)`,
                }}
              >
                <div
                  className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider uppercase leading-tight drop-shadow-[0_3px_0_rgba(8,10,16,0.95)]"
                  style={{ color: c.color }}
                >
                  {c.text}
                </div>
                {c.subtext && (
                  <div className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#f4efe6] drop-shadow-[0_2px_0_rgba(8,10,16,0.95)] mt-0.5">
                    {c.subtext}
                  </div>
                )}
              </div>
            );
          })()}
      </div>

      {/* BOTTOM CONTROLS: Persistent Hijack/Rescue Prompt + Action Dock + Bottom Thumb Controls */}
      <div className="mt-auto flex flex-col gap-2">
        {/* PERSISTENT HIJACK / RESCUE PROMPT (stays on screen for the full ~25m range) */}
        {(hud.captiveTruck?.canLeapToBreak || hud.hijackTargetLabel) && (
          <div className="relative z-20 flex justify-center">
            <button
              type="button"
              onClick={onTriggerLeapOrHijack}
              className="pointer-events-auto touch-manipulation bg-[#0e111a]/95 hover:bg-[#192032] active:scale-[0.98] border-2 px-4 py-2 shadow-2xl flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 transition-all cursor-pointer"
              style={{
                borderColor: hud.captiveTruck?.canLeapToBreak ? '#8cff2e' : '#ff7a29',
              }}
            >
              <span
                className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase leading-tight"
                style={{
                  color: hud.captiveTruck?.canLeapToBreak ? '#8cff2e' : '#ff7a29',
                }}
              >
                {hud.captiveTruck?.canLeapToBreak
                  ? gpGlyphs
                    ? `PRESS [${gpGlyphs.hijack}] · RESCUE — BREAK CAGE`
                    : 'PRESS [F] · RESCUE — BREAK CAGE'
                  : gpGlyphs
                    ? `PRESS [${gpGlyphs.hijack}] — HIJACK`
                    : 'PRESS [F] — HIJACK'}
              </span>
              <span className="font-mono text-[11px] sm:text-xs font-bold uppercase text-[#f4efe6]">
                {hud.captiveTruck?.canLeapToBreak
                  ? `Free ${hud.captiveTruck.riderName}`
                  : hud.hijackTargetLabel?.replace(/^Hijack\s+/i, '')}
              </span>
            </button>
          </div>
        )}

        {/* Desktop XL puts Steer Left | Action Dock | Brake/Throttle on one clean row;
            smaller viewports stack Action Dock cleanly above the thumb pads so zero controls overlap! */}
        <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-2">
          {/* ACTION DOCK (Middle on XL, Stacked above thumb pads on Phones/Tablets) */}
          <div className="flex flex-col items-center order-1 xl:order-2 min-w-0">
            <div className="pointer-events-auto mb-1">
              <button
                type="button"
                onClick={onToggleDock}
                className="touch-manipulation bg-[#0e111a]/90 hover:bg-[#1a2030] border border-[#2f3649] px-2.5 py-0.5 text-[10px] sm:text-[11px] font-mono text-[#9aa3b2] hover:text-[#f4efe6] flex items-center gap-1 transition-colors cursor-pointer"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Show Dock [{gpGlyphs ? gpGlyphs.dock : 'H'}]</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Hide Dock [{gpGlyphs ? gpGlyphs.dock : 'H'}]</span>
                  </>
                )}
              </button>
            </div>

            {/* DREAD BANK SPENDING BAR (Shield · Speed Burst · Free Cage-Break) */}
            {!dockCollapsed && (() => {
              const shieldCost = DREAD_SPEND_COSTS.crash_shield;
              const burstCost = DREAD_SPEND_COSTS.speed_burst;
              const cageCost = DREAD_SPEND_COSTS.cage_break;
              const canBuyShield =
                !hud.drivingSecretTruck && !hud.crashShieldActive && hud.bankDread >= shieldCost;
              const canBuyBurst = !hud.speedBurstActive && hud.bankDread >= burstCost;
              const hasCaptive = Boolean(hud.captiveTruck);
              const canBuyCage = hasCaptive && hud.bankDread >= cageCost;

              return (
                <div className="pointer-events-auto mb-1 bg-[#0e111a]/92 border-2 border-[#2a3142] px-2 py-1 shadow-lg flex flex-wrap items-center justify-center gap-1.5 max-w-full">
                  <div className="flex items-center gap-1 pr-1.5 border-r border-[#2a3142] font-mono text-[10px] sm:text-[11px] uppercase tabular-nums">
                    <Flame className="w-3.5 h-3.5 text-[#ff7a29] shrink-0" />
                    <span className="text-[#9aa3b2] hidden sm:inline">Bank</span>
                    <span className="font-bold text-[#ff7a29]">
                      {hud.bankDread.toLocaleString()}
                    </span>
                  </div>

                  {/* 1. Crash Shield */}
                  <button
                    type="button"
                    disabled={!canBuyShield}
                    onClick={() => onSpendDreadAction('crash_shield')}
                    title={
                      hud.drivingSecretTruck
                        ? 'SNITCHES GET STITCHES is already invincible'
                        : `Spend ${shieldCost} Dread for a 1-hit Crash Shield [Z]`
                    }
                    className={`touch-manipulation px-2 py-1 border text-left flex items-center gap-1.5 font-mono text-[10px] sm:text-[11px] transition-colors ${
                      hud.drivingSecretTruck
                        ? 'bg-[#2a1a0d] border-[#ff7a29] text-[#ffd166] cursor-default'
                        : hud.crashShieldActive
                          ? 'bg-[#0c2336] border-[#38bdf8] text-[#7dd3fc] cursor-default'
                          : canBuyShield
                            ? 'bg-[#141a28] hover:bg-[#1b273c] active:bg-[#223552] border-[#38bdf8]/80 text-[#f4efe6] cursor-pointer'
                            : 'bg-[#11141e] border-[#252b3a] text-[#647087] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <Shield
                      className={`w-3.5 h-3.5 shrink-0 ${
                        hud.drivingSecretTruck ? 'text-[#ffd166]' : 'text-[#38bdf8]'
                      }`}
                    />
                    <span className="font-bold uppercase tracking-wide">
                      {hud.drivingSecretTruck
                        ? 'Invincible'
                        : hud.crashShieldActive
                          ? 'Shield Armed'
                          : 'Shield'}
                    </span>
                    {!hud.drivingSecretTruck && (
                      <span className="text-[9px] px-1 bg-[#0b0e16] border border-[#2d3548] text-[#9aa3b2] hidden md:inline">
                        Z
                      </span>
                    )}
                    {!hud.drivingSecretTruck && !hud.crashShieldActive && (
                      <span
                        className={`font-bold tabular-nums ${
                          hud.bankDread >= shieldCost ? 'text-[#ff7a29]' : 'text-[#647087]'
                        }`}
                      >
                        {shieldCost}
                      </span>
                    )}
                  </button>

                  {/* 2. Short Speed Burst */}
                  <button
                    type="button"
                    disabled={!canBuyBurst}
                    onClick={() => onSpendDreadAction('speed_burst')}
                    title={`Spend ${burstCost} Dread for a short Overdrive Speed Burst [X]`}
                    className={`touch-manipulation relative overflow-hidden px-2 py-1 border text-left flex items-center gap-1.5 font-mono text-[10px] sm:text-[11px] transition-colors ${
                      hud.speedBurstActive
                        ? 'bg-[#2a210c] border-[#ffd166] text-[#ffe599] cursor-default'
                        : canBuyBurst
                          ? 'bg-[#141a28] hover:bg-[#282112] active:bg-[#382d16] border-[#ffd166]/80 text-[#f4efe6] cursor-pointer'
                          : 'bg-[#11141e] border-[#252b3a] text-[#647087] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    {hud.speedBurstActive && (
                      <div
                        className="absolute bottom-0 left-0 h-0.5 bg-[#ffd166]"
                        style={{ width: `${Math.round(hud.speedBurstFrac * 100)}%` }}
                      />
                    )}
                    <Zap className="w-3.5 h-3.5 text-[#ffd166] shrink-0" />
                    <span className="font-bold uppercase tracking-wide">
                      {hud.speedBurstActive ? 'Bursting!' : 'Speed Burst'}
                    </span>
                    <span className="text-[9px] px-1 bg-[#0b0e16] border border-[#2d3548] text-[#9aa3b2] hidden md:inline">
                      X
                    </span>
                    {!hud.speedBurstActive && (
                      <span
                        className={`font-bold tabular-nums ${
                          hud.bankDread >= burstCost ? 'text-[#ff7a29]' : 'text-[#647087]'
                        }`}
                      >
                        {burstCost}
                      </span>
                    )}
                  </button>

                  {/* 3. Free Cage-Break on Active Captive Truck */}
                  <button
                    type="button"
                    disabled={!canBuyCage}
                    onClick={() => onSpendDreadAction('cage_break')}
                    title={
                      hasCaptive
                        ? `Spend ${cageCost} Dread to instantly break ${hud.captiveTruck?.riderName}'s cage [C]`
                        : 'Wait for a Captive Monster Truck to appear'
                    }
                    className={`touch-manipulation px-2 py-1 border text-left flex items-center gap-1.5 font-mono text-[10px] sm:text-[11px] transition-colors ${
                      canBuyCage
                        ? 'bg-[#132217] hover:bg-[#1b3321] active:bg-[#22452b] border-[#8cff2e] text-[#f4efe6] cursor-pointer'
                        : 'bg-[#11141e] border-[#252b3a] text-[#647087] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <Unlock className="w-3.5 h-3.5 text-[#8cff2e] shrink-0" />
                    <span className="font-bold uppercase tracking-wide">
                      {hasCaptive ? 'Break Cage' : 'Cage Break'}
                    </span>
                    <span className="text-[9px] px-1 bg-[#0b0e16] border border-[#2d3548] text-[#9aa3b2] hidden md:inline">
                      C
                    </span>
                    <span
                      className={`font-bold tabular-nums ${
                        canBuyCage ? 'text-[#8cff2e]' : 'text-[#647087]'
                      }`}
                    >
                      {hasCaptive ? cageCost : `${cageCost} · Wait`}
                    </span>
                  </button>
                </div>
              );
            })()}

            {!dockCollapsed && (
              <div className="pointer-events-auto bg-[#0e111a]/92 border-2 border-[#2a3142] p-1 sm:px-2.5 sm:py-2 shadow-xl w-full sm:w-auto flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:justify-center gap-1 sm:gap-1.5 max-w-full">
                {/* 5 SCARE MECHANIC SLOTS (1-5): 5-col grid in portrait, inline flex items on landscape sm+ */}
                <div className="grid grid-cols-5 gap-1 w-full sm:contents">
                  {hud.scareSlots.map((slot) => {
                    const locked = slot.level <= 0;
                    const ready = !locked && slot.readyFrac >= 0.99;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={locked}
                        onClick={() => onSelectScare(slot.id)}
                        className={`touch-manipulation sm:shrink-0 relative overflow-hidden min-w-0 sm:min-w-[104px] sm:max-w-[124px] px-1 py-1 sm:px-2 sm:py-1.5 text-left border-2 transition-colors ${
                          locked
                            ? 'bg-[#12151f] border-[#232836] opacity-55 cursor-not-allowed'
                            : slot.selected
                              ? 'bg-[#1b2030] cursor-pointer'
                              : 'bg-[#141824] hover:bg-[#1c2233] active:bg-[#252d44] border-[#2d3447] cursor-pointer'
                        }`}
                        style={
                          !locked && slot.selected
                            ? { borderColor: slot.color }
                            : undefined
                        }
                      >
                        {/* Cooldown fill bar */}
                        {!locked && (
                          <div
                            className="absolute bottom-0 left-0 right-0 h-1 transition-[width] duration-75"
                            style={{
                              width: `${Math.round(slot.readyFrac * 100)}%`,
                              backgroundColor: ready ? slot.color : '#525c73',
                            }}
                          />
                        )}

                        <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono">
                          <span
                            className="font-bold px-1 bg-[#0b0e16] border border-[#30384b]"
                            style={{ color: locked ? '#6b7280' : slot.color }}
                          >
                            {gpGlyphs
                              ? slot.selected && !locked
                                ? gpGlyphs.scare
                                : `${gpGlyphs.prevScare}/${gpGlyphs.nextScare}`
                              : slot.hotkey}
                          </span>
                          {locked ? (
                            <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#6b7280]" />
                          ) : (
                            <span className="text-[#9aa3b2]">Lv{slot.level}</span>
                          )}
                        </div>

                        <div className="mt-0.5 sm:mt-1 font-display text-[10px] sm:text-sm tracking-wide uppercase text-[#f4efe6] leading-tight truncate sm:whitespace-normal">
                          {slot.name}
                        </div>
                        <div className="text-[9px] sm:text-[10px] text-[#8d96a8] leading-tight whitespace-normal hidden sm:block">
                          {locked ? 'Buy in Garage' : slot.category}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="w-px bg-[#2a3142] mx-0.5 hidden sm:block" />

                {/* PRIMARY ACTION ROW (Q Signature · F Hijack/Break · SHIFT Nitro): 3-col full-width grid in portrait, inline on sm+ */}
                <div className="grid grid-cols-3 gap-1 w-full sm:contents">
                  {/* CRYPTID SIGNATURE POWER (Q) */}
                  <button
                    type="button"
                    onClick={onTriggerSignature}
                    className="touch-manipulation sm:shrink-0 relative overflow-hidden min-w-0 sm:min-w-[126px] sm:max-w-[152px] px-1.5 py-1 sm:px-2.5 sm:py-1.5 text-left border-2 bg-[#161a27] hover:bg-[#20263a] active:bg-[#2a324d] transition-colors cursor-pointer"
                    style={{
                      borderColor:
                        hud.signatureReadyFrac >= 0.99 ? hud.signatureColor : '#30384b',
                    }}
                  >
                    <div
                      className="absolute bottom-0 left-0 h-1 transition-[width] duration-75"
                      style={{
                        width: `${Math.round(hud.signatureReadyFrac * 100)}%`,
                        backgroundColor: hud.signatureColor,
                      }}
                    />
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span
                        className="font-bold px-1 bg-[#0b0e16] border border-[#30384b]"
                        style={{ color: hud.signatureColor }}
                      >
                        {gpGlyphs ? gpGlyphs.signature : 'Q'}
                      </span>
                      <Flame
                        className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0"
                        style={{
                          color:
                            hud.signatureReadyFrac >= 0.99
                              ? hud.signatureColor
                              : '#556078',
                        }}
                      />
                    </div>
                    <div className="mt-0.5 sm:mt-1 font-display text-xs sm:text-sm tracking-wide uppercase text-[#f4efe6] leading-tight truncate sm:whitespace-normal">
                      {hud.signatureName}
                    </div>
                    <div className="text-[9px] sm:text-[10px] text-[#8d96a8] leading-tight whitespace-normal hidden sm:block">
                      {hud.signatureReadyFrac >= 0.99 ? 'Signature Ready' : 'Charging'}
                    </div>
                  </button>

                  {/* CONTEXTUAL HIJACK / LEAP / BREAK CAGE (F) */}
                  <button
                    type="button"
                    onClick={onTriggerLeapOrHijack}
                    className="touch-manipulation sm:shrink-0 relative overflow-hidden min-w-0 sm:min-w-[154px] sm:max-w-[186px] px-1.5 py-1 sm:px-2.5 sm:py-1.5 text-left border-2 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: leapHighlighted ? '#1f1b17' : '#141824',
                      borderColor: leapHighlighted ? leapAccent : '#2d3447',
                    }}
                  >
                    {hijackCooling && !hud.captiveTruck?.canLeapToBreak && (
                      <div
                        className="absolute bottom-0 left-0 h-1 transition-[width] duration-75"
                        style={{
                          width: `${Math.round(hud.hijackCooldownFrac * 100)}%`,
                          backgroundColor: '#ff7a29',
                        }}
                      />
                    )}
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                      <span
                        className="font-bold px-1 bg-[#0b0e16] border border-[#30384b]"
                        style={{ color: leapAccent }}
                      >
                        {gpGlyphs ? gpGlyphs.hijack : 'F'}
                      </span>
                      <span
                        className={`text-[8px] sm:text-[10px] tabular-nums truncate ${
                          hijackCooling && !hud.captiveTruck?.canLeapToBreak
                            ? 'text-[#ff7a29] font-bold'
                            : 'text-[#9aa3b2]'
                        }`}
                      >
                        {hud.captiveTruck?.canLeapToBreak
                          ? 'RESCUE'
                          : hud.hijackTargetLabel
                            ? 'STEAL'
                            : hijackCooling
                              ? `HIJACK ${hijackSecs}s`
                              : isOnFoot
                                ? 'MOUNT'
                                : 'STUNT'}
                      </span>
                    </div>
                    <div
                      className="mt-0.5 sm:mt-1 font-display text-xs sm:text-sm tracking-wide uppercase leading-tight truncate sm:whitespace-normal"
                      style={{ color: leapHighlighted ? leapAccent : '#f4efe6' }}
                    >
                      {leapActionTitle}
                    </div>
                    <div className="text-[9px] sm:text-[10px] text-[#9aa3b2] leading-tight whitespace-normal hidden sm:block">
                      {leapActionSub}
                    </div>
                  </button>

                  {/* NITRO BOOST (SHIFT) */}
                  <button
                    type="button"
                    onClick={onTriggerNitro}
                    className="touch-manipulation sm:shrink-0 relative overflow-hidden min-w-0 sm:min-w-[88px] px-1.5 py-1 sm:px-2 sm:py-1.5 text-left border-2 bg-[#141824] hover:bg-[#1c2233] active:bg-[#242e47] transition-colors cursor-pointer"
                    style={{
                      borderColor: hud.nitroActive
                        ? '#38bdf8'
                        : hud.nitroFrac >= 0.25
                          ? '#ff7a29'
                          : '#2d3447',
                    }}
                  >
                    <div
                      className="absolute bottom-0 left-0 h-1.5 transition-[width] duration-75"
                      style={{
                        width: `${Math.round(hud.nitroFrac * 100)}%`,
                        backgroundColor: hud.nitroActive ? '#38bdf8' : '#ff7a29',
                      }}
                    />
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="font-bold px-1 bg-[#0b0e16] border border-[#30384b] text-[#38bdf8]">
                        {gpGlyphs ? gpGlyphs.nitro : 'SHIFT'}
                      </span>
                      <Zap
                        className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0"
                        style={{
                          color: hud.nitroFrac >= 0.25 ? '#38bdf8' : '#525c73',
                        }}
                      />
                    </div>
                    <div className="mt-0.5 sm:mt-1 flex items-baseline justify-between gap-1">
                      <span className="font-display text-xs sm:text-sm tracking-wide uppercase text-[#f4efe6] leading-tight">
                        Nitro
                      </span>
                      <span className="text-[9px] sm:hidden font-mono text-[#8d96a8] tabular-nums">
                        {Math.round(hud.nitroFrac * 100)}%
                      </span>
                    </div>
                    <div className="text-[9px] sm:text-[10px] font-mono text-[#8d96a8] tabular-nums hidden sm:block">
                      {Math.round(hud.nitroFrac * 100)}%
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM THUMB CONTROLS ROW (Bottom-Left Steer + Bottom-Right Brake/Throttle) */}
          <div className="order-2 xl:contents flex items-end justify-between gap-2 sm:gap-3">
            {/* BOTTOM-LEFT: STEER LEFT / STEER RIGHT */}
            <div className="pointer-events-auto xl:order-1 flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                aria-label="Steer Left"
                {...bindHoldButton('left')}
                className={`touch-none select-none w-14 h-14 sm:w-[70px] sm:h-[70px] border-2 flex flex-col items-center justify-center shadow-xl transition-colors cursor-pointer ${
                  activeTouch.left
                    ? 'bg-[#ff5412] border-[#ffd6c2] text-[#0c0e14]'
                    : 'bg-[#0e111a]/90 border-[#343e56] hover:border-[#ff7a29] text-[#f4efe6]'
                }`}
              >
                <ChevronLeft className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.5]" />
                <span className="font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-wider leading-none -mt-0.5">
                  Left
                </span>
              </button>

              <button
                type="button"
                aria-label="Steer Right"
                {...bindHoldButton('right')}
                className={`touch-none select-none w-14 h-14 sm:w-[70px] sm:h-[70px] border-2 flex flex-col items-center justify-center shadow-xl transition-colors cursor-pointer ${
                  activeTouch.right
                    ? 'bg-[#ff5412] border-[#ffd6c2] text-[#0c0e14]'
                    : 'bg-[#0e111a]/90 border-[#343e56] hover:border-[#ff7a29] text-[#f4efe6]'
                }`}
              >
                <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.5]" />
                <span className="font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-wider leading-none -mt-0.5">
                  Right
                </span>
              </button>
            </div>

            {/* BOTTOM-RIGHT: BRAKE & THROTTLE */}
            <div className="pointer-events-auto xl:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                aria-label="Brake"
                {...bindHoldButton('brake')}
                className={`touch-none select-none w-14 h-14 sm:w-[70px] sm:h-[70px] border-2 flex flex-col items-center justify-center shadow-xl transition-colors cursor-pointer ${
                  activeTouch.brake
                    ? 'bg-[#ff2a54] border-[#ffc2cf] text-[#0c0e14]'
                    : 'bg-[#0e111a]/90 border-[#4d2834] hover:border-[#ff2a54] text-[#ff8aa0]'
                }`}
              >
                <ChevronDown className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.5]" />
                <span className="font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-wider leading-none">
                  {gpGlyphs ? gpGlyphs.brake : 'Brake'}
                </span>
              </button>

              <button
                type="button"
                aria-label="Throttle"
                {...bindHoldButton('throttle')}
                className={`touch-none select-none w-14 h-14 sm:w-[70px] sm:h-[70px] border-2 flex flex-col items-center justify-center shadow-xl transition-colors cursor-pointer ${
                  activeTouch.throttle
                    ? 'bg-[#8cff2e] border-[#e2ffc7] text-[#0c0e14]'
                    : 'bg-[#0e111a]/90 border-[#334d28] hover:border-[#8cff2e] text-[#8cff2e]'
                }`}
              >
                <ChevronUp className="w-6 h-6 sm:w-7 sm:h-7 stroke-[2.5]" />
                <span className="font-mono text-[9px] sm:text-[10px] font-bold uppercase tracking-wider leading-none">
                  {gpGlyphs ? gpGlyphs.gas : 'Gas'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
