import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Music,
  Settings,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { monsterRadio, type MonsterRadioState } from '../game/monsterRadio';

interface SettingsModalProps {
  muted: boolean;
  onToggleMute: () => void;
  onResetSaveConfirmed: () => void;
  onClose: () => void;
}

export function SettingsModal({
  muted,
  onToggleMute,
  onResetSaveConfirmed,
  onClose,
}: SettingsModalProps) {
  const [radioState, setRadioState] = useState<MonsterRadioState>(() =>
    monsterRadio.getState(),
  );
  const [sfxVolume, setSfxVolume] = useState<number>(() =>
    soundEngine.getSfxVolume(),
  );
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    return monsterRadio.subscribe(setRadioState);
  }, []);

  const musicPct = Math.round(radioState.volume * 100);
  const sfxPct = Math.round(sfxVolume * 100);

  return (
    <div className="fixed inset-0 z-30 bg-[#080a12]/85 flex items-center justify-center p-4">
      <div className="ink-panel w-full max-w-md p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto ink-scroll">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#283044] pb-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-widest text-[#ff7a29]">
              Cryptids &amp; Chrome
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-wide text-[#f4efe6] leading-none mt-1 flex items-center gap-2">
              <Settings className="w-6 h-6 text-[#ff7a29] shrink-0" />
              <span>Settings</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playGarageClick();
              onClose();
            }}
            aria-label="Close Settings"
            className="bg-[#1b2030] hover:bg-[#262d42] border border-[#343d54] text-[#f4efe6] p-2 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sound On/Off */}
        <div className="bg-[#121622] border-2 border-[#2a3142] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {muted ? (
              <VolumeX className="w-5 h-5 text-[#9aa3b2] shrink-0" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#8cff2e] shrink-0" />
            )}
            <div>
              <div className="font-display text-lg font-bold uppercase tracking-wide text-[#f4efe6] leading-tight">
                Master Sound
              </div>
              <div className="font-mono text-[11px] text-[#9aa3b2]">
                {muted ? 'All game audio is muted' : 'Music & sound effects active'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className={`px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-wider border-2 transition-colors cursor-pointer shrink-0 ${
              muted
                ? 'bg-[#1a1f2d] border-[#454f66] text-[#9aa3b2] hover:border-[#ff7a29] hover:text-[#f4efe6]'
                : 'bg-[#8cff2e] border-[#c8ff99] text-[#0b0e18] hover:bg-[#a6ff59]'
            }`}
          >
            {muted ? 'Off' : 'On'}
          </button>
        </div>

        {/* Volume Sliders */}
        <div className="space-y-4">
          {/* Music Volume */}
          <div className="bg-[#121622] border border-[#2a3142] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="settings-music-volume"
                className="flex items-center gap-2 font-display text-base font-bold uppercase tracking-wide text-[#f4efe6]"
              >
                <Music className="w-4 h-4 text-[#ff7a29]" />
                <span>Music Volume</span>
              </label>
              <span className="font-mono text-xs font-bold text-[#ff7a29] tabular-nums">
                {musicPct}%
              </span>
            </div>
            <input
              id="settings-music-volume"
              type="range"
              min={0}
              max={100}
              value={musicPct}
              onChange={(e) => {
                monsterRadio.setVolume(Number(e.target.value) / 100);
              }}
              className="w-full h-2 bg-[#1c2233] cursor-pointer"
              style={{ accentColor: '#ff7a29' }}
            />
          </div>

          {/* Sound Effects Volume */}
          <div className="bg-[#121622] border border-[#2a3142] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="settings-sfx-volume"
                className="flex items-center gap-2 font-display text-base font-bold uppercase tracking-wide text-[#f4efe6]"
              >
                <Volume2 className="w-4 h-4 text-[#8cff2e]" />
                <span>Sound Effects Volume</span>
              </label>
              <span className="font-mono text-xs font-bold text-[#8cff2e] tabular-nums">
                {sfxPct}%
              </span>
            </div>
            <input
              id="settings-sfx-volume"
              type="range"
              min={0}
              max={100}
              value={sfxPct}
              onChange={(e) => {
                const v = Number(e.target.value) / 100;
                setSfxVolume(v);
                soundEngine.setSfxVolume(v);
              }}
              onPointerUp={() => {
                if (!muted && sfxVolume > 0) {
                  soundEngine.playGarageClick();
                }
              }}
              className="w-full h-2 bg-[#1c2233] cursor-pointer"
              style={{ accentColor: '#8cff2e' }}
            />
          </div>
        </div>

        {/* Reset Save Section with Confirmation Prompt */}
        <div className="bg-[#1b1015] border-2 border-[#5c2030] p-3.5 space-y-2.5">
          <div className="flex items-center gap-2 text-[#ff6b81]">
            <Trash2 className="w-4 h-4 shrink-0" />
            <span className="font-display text-base font-bold uppercase tracking-wide">
              Reset Save Data
            </span>
          </div>

          {!confirmingReset ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <p className="text-xs text-[#c9b8be] leading-snug">
                Clears your Dread Bank, unlocked cryptids, bikes, and upgrades.
              </p>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playGarageClick();
                  setConfirmingReset(true);
                }}
                className="px-3.5 py-2 bg-[#2b121a] hover:bg-[#3f1925] border border-[#ff2a54]/70 text-[#ff8fa3] font-mono text-xs font-bold uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors shrink-0"
              >
                Reset Save
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 bg-[#12080c] border border-[#ff2a54] p-3">
              <div className="flex items-start gap-2 text-xs text-[#ffd6dc]">
                <AlertTriangle className="w-4 h-4 text-[#ff2a54] shrink-0 mt-0.5" />
                <span>
                  Are you sure you want to permanently erase all saved progress?
                  This cannot be undone.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingReset(false);
                    onResetSaveConfirmed();
                  }}
                  className="flex-1 py-2 bg-[#ff2a54] hover:bg-[#ff4d6d] text-[#0c0e14] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playGarageClick();
                    setConfirmingReset(false);
                  }}
                  className="flex-1 py-2 bg-[#1a2030] hover:bg-[#242c42] border border-[#3a455e] text-[#f4efe6] font-mono text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Back to Title */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playGarageClick();
            onClose();
          }}
          className="w-full py-2.5 bg-[#1a2030] hover:bg-[#242c42] border-2 border-[#3a455e] hover:border-[#ff7a29] text-[#f4efe6] font-display text-xl font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 text-[#ff7a29]" />
          <span>Back to Title</span>
        </button>
      </div>
    </div>
  );
}

interface CreditsModalProps {
  onClose: () => void;
}

export function CreditsModal({ onClose }: CreditsModalProps) {
  return (
    <div className="fixed inset-0 z-30 bg-[#080a12]/85 flex items-center justify-center p-4">
      <div className="ink-panel w-full max-w-md p-5 sm:p-6 space-y-5 max-h-[92dvh] overflow-y-auto ink-scroll">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#283044] pb-3">
          <div className="font-mono text-[11px] uppercase tracking-widest text-[#ff7a29]">
            Credits
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playGarageClick();
              onClose();
            }}
            aria-label="Close Credits"
            className="bg-[#1b2030] hover:bg-[#262d42] border border-[#343d54] text-[#f4efe6] p-2 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Credits Content */}
        <div className="text-center space-y-4 py-2">
          <div>
            <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-wider text-[#f4efe6] leading-none">
              CRYPTIDS &amp; CHROME
            </h2>
            <div className="mx-auto mt-2.5 h-1 w-40 bg-[#8cff2e]" />
          </div>

          <div className="space-y-1.5">
            <p className="font-display text-2xl font-bold uppercase tracking-wide text-[#ff7a29]">
              An Out of Lines Press game
            </p>
            <p className="font-mono text-sm uppercase tracking-[0.22em] text-[#cfd5e2]">
              Color Everything
            </p>
          </div>

          <div className="pt-2">
            <a
              href="https://outoflinespress.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#141a28] hover:bg-[#1e273d] border-2 border-[#ff7a29] px-5 py-2.5 font-mono text-sm font-bold text-[#ff9b54] hover:text-[#ffd166] transition-colors"
            >
              <span>outoflinespress.com</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </a>
          </div>
        </div>

        {/* Back to Title */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playGarageClick();
            onClose();
          }}
          className="w-full py-2.5 bg-[#1a2030] hover:bg-[#242c42] border-2 border-[#3a455e] hover:border-[#ff7a29] text-[#f4efe6] font-display text-xl font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 text-[#ff7a29]" />
          <span>Back to Title</span>
        </button>
      </div>
    </div>
  );
}
