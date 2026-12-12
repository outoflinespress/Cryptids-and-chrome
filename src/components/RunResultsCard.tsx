import { useState } from 'react';
import {
  Check,
  Download,
  Flame,
  Gauge,
  Home,
  MapPin,
  Play,
  Share2,
  Truck,
  Wrench,
  Zap,
} from 'lucide-react';
import { getRider, SECRET_MONSTER_TRUCK } from '../game/catalog';
import type { getControllerGlyphs } from '../game/gamepad';
import { BikeDef, PlayerSave, RiderDef, RunSummaryData } from '../game/types';
import { MonsterArtwork } from './MonsterArtwork';

type ControllerGlyphs = ReturnType<typeof getControllerGlyphs>;

interface RunResultsCardProps {
  summary: RunSummaryData;
  save: PlayerSave;
  activeRider: RiderDef;
  activeBike: BikeDef;
  affordableCount: number;
  gpGlyphs: ControllerGlyphs | null;
  onOpenGarage: () => void;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

function drawResultsCardToCanvas(
  summary: RunSummaryData,
  save: PlayerSave,
  activeRider: RiderDef,
  activeBike: BikeDef,
): HTMLCanvasElement {
  const w = 1080;
  const h = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Midnight highway gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#090c14');
  bg.addColorStop(0.45, '#121626');
  bg.addColorStop(1, '#080a11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle harvest-moon radial glow in top-right
  const glow = ctx.createRadialGradient(w * 0.84, 150, 15, w * 0.84, 150, 320);
  glow.addColorStop(0, 'rgba(255, 122, 41, 0.32)');
  glow.addColorStop(0.5, 'rgba(255, 84, 18, 0.12)');
  glow.addColorStop(1, 'rgba(255, 84, 18, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, 520);

  // Outer graphic-novel ink frame
  ctx.strokeStyle = '#ff7a29';
  ctx.lineWidth = 10;
  ctx.strokeRect(26, 26, w - 52, h - 52);
  ctx.strokeStyle = '#2d3548';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // 2. Title & Rider Header
  ctx.fillStyle = '#ff7a29';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(
    summary.endedByDefeat
      ? 'WIPED OUT ON THE EXPRESSWAY'
      : 'MIDNIGHT HAUL BANKED',
    76,
    102,
  );

  ctx.fillStyle = '#f4efe6';
  ctx.font = '800 84px "Big Shoulders Display", Impact, sans-serif';
  ctx.fillText('CRYPTIDS & CHROME', 74, 186);

  // Accent bar under title
  ctx.fillStyle = '#8cff2e';
  ctx.fillRect(76, 204, 520, 6);

  const drivingSecretTruck = Boolean(
    save.unlockedSecretTruck && save.equipped.driveSecretTruck,
  );
  ctx.fillStyle = '#c9d0dc';
  ctx.font = '700 26px monospace';
  ctx.fillText(
    drivingSecretTruck
      ? `${SECRET_MONSTER_TRUCK.name} · ${SECRET_MONSTER_TRUCK.epithet.toUpperCase()}`
      : `${activeRider.name.toUpperCase()} · ${activeBike.name.toUpperCase()}`,
    76,
    248,
  );

  // Optional NEW RECORD stamp
  if (summary.isNewRecord) {
    ctx.fillStyle = '#8cff2e';
    ctx.fillRect(w - 310, 82, 234, 52);
    ctx.fillStyle = '#0b0e18';
    ctx.font = '800 26px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NEW RECORD!', w - 193, 117);
    ctx.textAlign = 'left';
  }

  // 3. Dread Banked Hero Banner
  ctx.fillStyle = '#151a29';
  ctx.fillRect(76, 286, w - 152, 136);
  ctx.strokeStyle = '#ff7a29';
  ctx.lineWidth = 4;
  ctx.strokeRect(76, 286, w - 152, 136);

  ctx.fillStyle = '#9aa3b2';
  ctx.font = '700 22px monospace';
  ctx.fillText('DREAD BANKED THIS RUN', 108, 326);

  ctx.fillStyle = '#ff7a29';
  ctx.font = '800 66px monospace';
  ctx.fillText(`+${summary.dreadEarned.toLocaleString()}`, 108, 396);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#9aa3b2';
  ctx.font = '700 22px monospace';
  ctx.fillText('TOTAL BANK', w - 108, 326);

  ctx.fillStyle = '#f4efe6';
  ctx.font = '800 44px monospace';
  ctx.fillText(save.dread.toLocaleString(), w - 108, 388);
  ctx.textAlign = 'left';

  // 4. Four Headline Stat Boxes (2x2 Grid): Top Speed, Monsters Freed, Distance, Best Near-Miss Streak
  const headlineStats = [
    {
      label: 'TOP SPEED',
      value: `${summary.maxMph} MPH`,
      accent: '#ff7a29',
    },
    {
      label: 'MONSTERS FREED',
      value: `${summary.rescuedRiders.length}`,
      accent: '#8cff2e',
    },
    {
      label: 'DISTANCE',
      value: `${summary.distanceMiles.toFixed(2)} MI`,
      accent: '#f4efe6',
    },
    {
      label: 'BEST NEAR-MISS STREAK',
      value: `${summary.bestNearMissStreak}×`,
      accent: '#38bdf8',
    },
  ];

  const boxW = (w - 152 - 28) / 2;
  const boxH = 196;
  const startY = 456;

  headlineStats.forEach((stat, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = 76 + col * (boxW + 28);
    const by = startY + row * (boxH + 28);

    ctx.fillStyle = '#121624';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = '#2d3548';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, boxW, boxH);

    // Top accent strip
    ctx.fillStyle = stat.accent;
    ctx.fillRect(bx, by, boxW, 8);

    ctx.fillStyle = '#9aa3b2';
    ctx.font = '700 22px monospace';
    ctx.fillText(stat.label, bx + 28, by + 56);

    ctx.fillStyle = stat.accent;
    ctx.font = '800 68px monospace';
    ctx.fillText(stat.value, bx + 28, by + 148);
  });

  // 5. Secondary Stats Strip
  const secY = startY + boxH * 2 + 56;
  ctx.fillStyle = '#101420';
  ctx.fillRect(76, secY, w - 152, 112);
  ctx.strokeStyle = '#262e42';
  ctx.lineWidth = 2;
  ctx.strokeRect(76, secY, w - 152, 112);

  const secondary = [
    { label: 'WRECKS', val: `${summary.wreckedCount}` },
    { label: 'HIJACKS', val: `${summary.hijackedCount}` },
    { label: 'BEST COMBO', val: `${summary.bestCombo}×` },
    { label: 'PROPS', val: `${summary.propsTriggered}` },
  ];
  const secColW = (w - 152) / secondary.length;
  secondary.forEach((item, idx) => {
    const cx = 76 + idx * secColW + secColW / 2;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8b94a7';
    ctx.font = '700 20px monospace';
    ctx.fillText(item.label, cx, secY + 42);
    ctx.fillStyle = '#f4efe6';
    ctx.font = '800 36px monospace';
    ctx.fillText(item.val, cx, secY + 88);
  });
  ctx.textAlign = 'left';

  // 6. Monsters Freed Names Strip (if any)
  const freedY = secY + 140;
  if (summary.rescuedRiders.length > 0) {
    ctx.fillStyle = '#131d18';
    ctx.fillRect(76, freedY, w - 152, 112);
    ctx.strokeStyle = '#8cff2e';
    ctx.lineWidth = 3;
    ctx.strokeRect(76, freedY, w - 152, 112);

    ctx.fillStyle = '#8cff2e';
    ctx.font = '700 22px monospace';
    ctx.fillText('FREED & UNLOCKED THIS RUN', 104, freedY + 40);

    const names = summary.rescuedRiders
      .map((id) => getRider(id).name.toUpperCase())
      .join('  ·  ');
    ctx.fillStyle = '#f4efe6';
    ctx.font = '800 30px "Big Shoulders Display", Impact, sans-serif';
    ctx.fillText(names.slice(0, 62), 104, freedY + 86);
  } else {
    ctx.fillStyle = '#101420';
    ctx.fillRect(76, freedY, w - 152, 92);
    ctx.strokeStyle = '#252c3e';
    ctx.lineWidth = 2;
    ctx.strokeRect(76, freedY, w - 152, 92);
    ctx.fillStyle = '#7d879b';
    ctx.font = '700 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      'HUNT CAPTIVE TRUCKS & BOSS CHASES TO EXPAND YOUR ROSTER',
      w / 2,
      freedY + 54,
    );
    ctx.textAlign = 'left';
  }

  // 7. Footer
  ctx.fillStyle = '#6c768a';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CRYPTIDS & CHROME · HALLOWEEN IS EVERY DAY', w / 2, h - 66);
  ctx.textAlign = 'left';

  return canvas;
}

export function RunResultsCard({
  summary,
  save,
  activeRider,
  activeBike,
  affordableCount,
  gpGlyphs,
  onOpenGarage,
  onPlayAgain,
  onBackToTitle,
}: RunResultsCardProps) {
  const [shareStatus, setShareStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const handleSaveCardImage = async () => {
    if (shareStatus === 'saving') return;
    setShareStatus('saving');

    try {
      const canvas = drawResultsCardToCanvas(summary, save, activeRider, activeBike);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png'),
      );
      if (!blob) {
        setShareStatus('idle');
        return;
      }

      const fileName = `cryptids-and-chrome-${summary.maxMph}mph.png`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);

      setShareStatus('saved');
      window.setTimeout(() => setShareStatus('idle'), 2800);
    } catch {
      setShareStatus('idle');
    }
  };

  return (
    <div className="fixed inset-0 z-30 bg-[#080a12]/85 flex items-center justify-center p-4">
      <div className="ink-panel w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto ink-scroll">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-xs uppercase tracking-widest text-[#ff7a29]">
              {summary.endedByDefeat
                ? 'Wiped Out on the Expressway'
                : 'Midnight Haul Banked'}
            </div>
            <h2 className="font-display text-4xl font-extrabold uppercase tracking-wide text-[#f4efe6] leading-none mt-1">
              Run Results Card
            </h2>
            <div className="mt-1 font-mono text-[11px] uppercase text-[#9aa3b2]">
              {save.unlockedSecretTruck && save.equipped.driveSecretTruck
                ? `${SECRET_MONSTER_TRUCK.name} · ${SECRET_MONSTER_TRUCK.epithet}`
                : `${activeRider.name} · ${activeBike.name}`}
            </div>
          </div>
          {summary.isNewRecord && (
            <div className="bg-[#8cff2e] text-[#0c0e14] font-mono text-xs font-bold uppercase px-2.5 py-1 shrink-0">
              New Record
            </div>
          )}
        </div>

        {/* Primary Haul Box */}
        <div className="bg-[#121622] border-2 border-[#ff7a29]/70 p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Flame className="w-6 h-6 text-[#ff7a29]" />
            <div>
              <div className="font-mono text-[11px] uppercase text-[#9aa3b2]">
                Dread Banked
              </div>
              <div className="font-mono text-3xl font-bold text-[#ff7a29] tabular-nums leading-none">
                +{summary.dreadEarned.toLocaleString()}
              </div>
            </div>
          </div>
          <div className="text-right font-mono">
            <div className="text-[11px] uppercase text-[#9aa3b2]">Total Bank</div>
            <div className="text-lg font-bold text-[#f4efe6] tabular-nums">
              {save.dread.toLocaleString()}
            </div>
          </div>
        </div>

        {/* 4 Headline Results Card Stats: Top Speed · Monsters Freed · Distance · Best Near-Miss Streak */}
        <div className="grid grid-cols-2 gap-2.5 font-mono">
          <div className="ink-card border-t-2 border-t-[#ff7a29] p-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase text-[#9aa3b2]">
              <Gauge className="w-3.5 h-3.5 text-[#ff7a29]" />
              <span>Top Speed</span>
            </div>
            <div className="text-2xl font-bold text-[#ff7a29] tabular-nums mt-1">
              {summary.maxMph}{' '}
              <span className="text-xs font-normal text-[#c9d0dc]">MPH</span>
            </div>
          </div>

          <div className="ink-card border-t-2 border-t-[#8cff2e] p-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase text-[#9aa3b2]">
              <Truck className="w-3.5 h-3.5 text-[#8cff2e]" />
              <span>Monsters Freed</span>
            </div>
            <div className="text-2xl font-bold text-[#8cff2e] tabular-nums mt-1">
              {summary.rescuedRiders.length}
            </div>
          </div>

          <div className="ink-card border-t-2 border-t-[#f4efe6] p-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase text-[#9aa3b2]">
              <MapPin className="w-3.5 h-3.5 text-[#f4efe6]" />
              <span>Distance</span>
            </div>
            <div className="text-2xl font-bold text-[#f4efe6] tabular-nums mt-1">
              {summary.distanceMiles.toFixed(2)}{' '}
              <span className="text-xs font-normal text-[#9aa3b2]">mi</span>
            </div>
          </div>

          <div className="ink-card border-t-2 border-t-[#38bdf8] p-3">
            <div className="flex items-center gap-1.5 text-[10px] uppercase text-[#9aa3b2]">
              <Zap className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>Best Near-Miss Streak</span>
            </div>
            <div className="text-2xl font-bold text-[#38bdf8] tabular-nums mt-1">
              {summary.bestNearMissStreak}×
            </div>
          </div>
        </div>

        {/* Compact Secondary Stats Row */}
        <div className="grid grid-cols-4 gap-2 font-mono text-center">
          <div className="bg-[#121622] border border-[#262e42] py-2 px-1">
            <div className="text-[9px] uppercase text-[#8b94a7]">Wrecks</div>
            <div className="text-sm font-bold text-[#f4efe6] tabular-nums">
              {summary.wreckedCount}
            </div>
          </div>
          <div className="bg-[#121622] border border-[#262e42] py-2 px-1">
            <div className="text-[9px] uppercase text-[#8b94a7]">Hijacks</div>
            <div className="text-sm font-bold text-[#ff7a29] tabular-nums">
              {summary.hijackedCount}
            </div>
          </div>
          <div className="bg-[#121622] border border-[#262e42] py-2 px-1">
            <div className="text-[9px] uppercase text-[#8b94a7]">Best Combo</div>
            <div className="text-sm font-bold text-[#8cff2e] tabular-nums">
              {summary.bestCombo}×
            </div>
          </div>
          <div className="bg-[#121622] border border-[#262e42] py-2 px-1">
            <div className="text-[9px] uppercase text-[#8b94a7]">Props</div>
            <div className="text-sm font-bold text-[#f4efe6] tabular-nums">
              {summary.propsTriggered}
            </div>
          </div>
        </div>

        {/* Rescued / Caught Cryptids Showcase */}
        {summary.rescuedRiders.length > 0 && (
          <div className="bg-[#131b18] border-2 border-[#8cff2e]/60 p-3.5">
            <div className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wide text-[#8cff2e]">
              <Truck className="w-4 h-4" />
              <span>
                Monsters Freed &amp; Unlocked ({summary.rescuedRiders.length})
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {summary.rescuedRiders.map((rid) => {
                const r = getRider(rid);
                return (
                  <div
                    key={rid}
                    className="bg-[#121622] border border-[#2f3b32] p-1.5"
                  >
                    <MonsterArtwork rider={r} className="w-full h-24" />
                    <div className="mt-1 font-display text-sm uppercase text-[#f4efe6] truncate">
                      {r.name}
                    </div>
                    <div
                      className="text-[10px] font-mono"
                      style={{ color: r.bossExclusive ? '#ff2a54' : '#8cff2e' }}
                    >
                      {r.bossExclusive ? 'Boss Unlocked!' : 'Now Playable in Garage'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Share / Save Results Card Image Button */}
        <button
          type="button"
          onClick={handleSaveCardImage}
          className={`w-full py-2.5 border-2 font-display text-xl font-extrabold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            shareStatus === 'saved'
              ? 'bg-[#13291b] border-[#8cff2e] text-[#8cff2e]'
              : 'bg-[#122236] hover:bg-[#19304d] border-[#38bdf8] text-[#e0f2fe]'
          }`}
        >
          {shareStatus === 'saved' ? (
            <>
              <Check className="w-5 h-5" />
              <span>Results Card Image Saved!</span>
            </>
          ) : (
            <>
              <Share2 className="w-5 h-5 text-[#38bdf8]" />
              <span>Share Results Card (Save PNG)</span>
              <Download className="w-4 h-4 text-[#7dd3fc]" />
            </>
          )}
        </button>

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenGarage}
            className="py-3 bg-[#1a2030] hover:bg-[#242c42] border-2 border-[#3a455e] hover:border-[#ff7a29] text-[#f4efe6] font-display text-xl font-bold tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
          >
            <Wrench className="w-5 h-5 text-[#ff7a29]" />
            <span>Open Garage</span>
            {gpGlyphs && (
              <span className="font-mono text-xs bg-[#0b0e16] text-[#ff7a29] border border-[#3a455e] px-1.5 py-0.5">
                {gpGlyphs.hijack}
              </span>
            )}
            {affordableCount > 0 && (
              <span className="font-mono text-[11px] font-bold bg-[#8cff2e] text-[#0b0e18] px-2 py-0.5">
                {affordableCount}{' '}
                {affordableCount === 1 ? 'Upgrade Ready' : 'Upgrades Ready'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onPlayAgain}
            className="py-3 bg-[#ff5412] hover:bg-[#ff6d33] text-[#0c0e14] font-display text-xl font-extrabold tracking-wider uppercase flex items-center justify-center gap-2 border-2 border-[#ffb08a] cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Hit Highway Again</span>
            {gpGlyphs && (
              <span className="font-mono text-xs bg-[#0c0e14] text-[#ffb08a] px-1.5 py-0.5">
                {gpGlyphs.confirm}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onBackToTitle}
          className="w-full py-2.5 bg-[#121622] hover:bg-[#1b2234] border-2 border-[#2a3248] hover:border-[#9aa3b2] text-[#c9d0dc] hover:text-[#f4efe6] font-display text-lg font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Back to Title</span>
        </button>
      </div>
    </div>
  );
}
