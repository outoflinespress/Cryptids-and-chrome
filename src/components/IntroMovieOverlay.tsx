import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { gamepadManager } from '../game/gamepad';

export type IntroPhase = 'PROMPT' | 'PLAYING' | 'DONE';

export const INTRO_VIDEO_URL = 'https://outoflinespress.com/intro.mp4';

interface IntroMovieOverlayProps {
  phase: IntroPhase;
  onStartPlayback: () => void;
  onFinish: () => void;
}

export function IntroMovieOverlay({
  phase,
  onStartPlayback,
  onFinish,
}: IntroMovieOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const phaseRef = useRef<IntroPhase>(phase);
  phaseRef.current = phase;

  const finishedRef = useRef(false);
  const loadFailedRef = useRef(false);
  const hasStartedPlayingRef = useRef(false);
  const playAttemptedRef = useRef(false);
  const skipAllowedAtRef = useRef(0);

  // Reset per-session guards when returning to DONE or re-entering PROMPT/PLAYING
  useLayoutEffect(() => {
    if (phase === 'DONE') {
      loadFailedRef.current = false;
      hasStartedPlayingRef.current = false;
      playAttemptedRef.current = false;
    } else {
      finishedRef.current = false;
    }
  }, [phase]);

  const finishIntro = useCallback(() => {
    if (finishedRef.current || phaseRef.current === 'DONE') return;
    finishedRef.current = true;

    const video = videoRef.current;
    if (video) {
      try {
        video.pause();
        video.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
    }

    gamepadManager.clearEdges();
    onFinish();
  }, [onFinish]);

  const beginVideoPlayback = useCallback(() => {
    if (finishedRef.current) return;

    const video = videoRef.current;
    if (!video || loadFailedRef.current || video.error) {
      finishIntro();
      return;
    }

    playAttemptedRef.current = true;
    hasStartedPlayingRef.current = false;
    skipAllowedAtRef.current = performance.now() + 280;

    if (phaseRef.current !== 'PLAYING') {
      onStartPlayback();
    }

    try {
      video.currentTime = 0;
    } catch {
      // Ignore seek errors before metadata is loaded
    }

    video.muted = false;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch((err: unknown) => {
        if (finishedRef.current || phaseRef.current === 'DONE') return;
        const errName =
          err && typeof err === 'object' && 'name' in err
            ? String((err as { name?: unknown }).name)
            : '';

        // If started via gamepad poll where the browser blocks unmuted autoplay,
        // fall back to muted playback rather than blocking the player; if even that
        // fails, skip silently to the title screen.
        if (errName === 'NotAllowedError') {
          video.muted = true;
          const retry = video.play();
          if (retry && typeof retry.catch === 'function') {
            retry.catch(() => {
              finishIntro();
            });
          }
          return;
        }

        // Any network, decode, or media load failure skips silently to the title screen
        finishIntro();
      });
    }
  }, [finishIntro, onStartPlayback]);

  // Handle direct entry into PLAYING (e.g., clicking "WATCH INTRO" on the title screen)
  useLayoutEffect(() => {
    if (phase !== 'PLAYING') return;
    const video = videoRef.current;
    if (!video) {
      finishIntro();
      return;
    }
    if (!playAttemptedRef.current) {
      beginVideoPlayback();
    }
  }, [phase, beginVideoPlayback, finishIntro]);

  // Safety timeout: if the remote video never begins playing (hung network), skip silently
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const timer = window.setTimeout(() => {
      if (!hasStartedPlayingRef.current && phaseRef.current === 'PLAYING') {
        finishIntro();
      }
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [phase, finishIntro]);

  // Keyboard listener: any key starts from PROMPT or skips during PLAYING
  useEffect(() => {
    if (phase === 'DONE') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;

      if (phaseRef.current === 'PROMPT') {
        beginVideoPlayback();
      } else if (
        phaseRef.current === 'PLAYING' &&
        performance.now() >= skipAllowedAtRef.current
      ) {
        finishIntro();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [phase, beginVideoPlayback, finishIntro]);

  // Gamepad listener: any newly pressed gamepad button starts from PROMPT or skips during PLAYING
  useEffect(() => {
    if (phase === 'DONE') return;

    let rafId = 0;
    let primed = false;
    const prevButtons = new Map<number, boolean[]>();

    const pollGamepads = () => {
      if (phaseRef.current === 'DONE') return;

      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        const pads = navigator.getGamepads();
        let anyNewlyPressed = false;

        if (pads) {
          for (let i = 0; i < pads.length; i++) {
            const gp = pads[i];
            if (!gp || !gp.connected) {
              prevButtons.delete(i);
              continue;
            }
            const prev = prevButtons.get(i) ?? [];
            const next: boolean[] = new Array(gp.buttons.length);
            for (let b = 0; b < gp.buttons.length; b++) {
              const btn = gp.buttons[b];
              const pressed = Boolean(btn && (btn.pressed || btn.value >= 0.45));
              next[b] = pressed;
              if (primed && pressed && !prev[b]) {
                anyNewlyPressed = true;
              }
            }
            prevButtons.set(i, next);
          }
        }

        primed = true;

        if (anyNewlyPressed) {
          if (phaseRef.current === 'PROMPT') {
            beginVideoPlayback();
          } else if (
            phaseRef.current === 'PLAYING' &&
            performance.now() >= skipAllowedAtRef.current
          ) {
            finishIntro();
            return;
          }
        }
      }

      rafId = window.requestAnimationFrame(pollGamepads);
    };

    rafId = window.requestAnimationFrame(pollGamepads);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, beginVideoPlayback, finishIntro]);

  if (phase === 'DONE') {
    return null;
  }

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (phaseRef.current === 'PROMPT') {
      beginVideoPlayback();
    } else if (
      phaseRef.current === 'PLAYING' &&
      performance.now() >= skipAllowedAtRef.current
    ) {
      finishIntro();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={phase === 'PROMPT' ? 'Start Cryptids and Chrome intro' : 'Cryptids and Chrome intro movie'}
      onPointerDown={handleOverlayPointerDown}
      className="fixed inset-0 z-50 bg-black flex items-center justify-center overflow-hidden select-none cursor-pointer touch-manipulation"
    >
      {/* 16:9 letterboxed/pillarboxed video player (never stretched or cropped) */}
      <video
        ref={videoRef}
        src={INTRO_VIDEO_URL}
        playsInline
        preload="auto"
        onPlaying={() => {
          hasStartedPlayingRef.current = true;
        }}
        onTimeUpdate={() => {
          if (videoRef.current && videoRef.current.currentTime > 0) {
            hasStartedPlayingRef.current = true;
          }
        }}
        onEnded={finishIntro}
        onError={() => {
          loadFailedRef.current = true;
          if (phaseRef.current === 'PLAYING') {
            finishIntro();
          }
        }}
        className={`w-full h-full object-contain bg-black transition-opacity duration-150 ${
          phase === 'PLAYING' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* First-load interaction prompt over dark screen (unlocks browser audio) */}
      {phase === 'PROMPT' && (
        <div className="absolute inset-0 bg-[#07090f] flex flex-col items-center justify-center px-6 text-center">
          <div className="font-display text-4xl sm:text-6xl font-extrabold tracking-wider uppercase text-[#f4efe6]">
            Cryptids &amp; Chrome
          </div>
          <div className="mt-3 h-[3px] w-32 bg-[#ff7a29]" />
          <div className="mt-8 font-mono text-sm sm:text-base font-bold tracking-[0.22em] uppercase text-[#f4efe6]">
            TAP OR PRESS ANY KEY
          </div>
        </div>
      )}

      {/* Discreet bottom-right skip hint while video is playing */}
      {phase === 'PLAYING' && (
        <div className="pointer-events-none absolute bottom-4 right-4 bg-black/65 px-3 py-1.5 font-mono text-[11px] tracking-wider uppercase text-[#d8dee9]">
          Tap or press any key to skip
        </div>
      )}
    </div>
  );
}
