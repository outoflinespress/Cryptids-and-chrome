export type ControllerBrand = 'playstation' | 'xbox' | 'generic';

export interface ControllerInfo {
  connected: boolean;
  brand: ControllerBrand;
  label: string;
  index: number | null;
}

export interface GamepadJustPressed {
  scare: boolean;
  nitro: boolean;
  signature: boolean;
  hijack: boolean;
  prevScare: boolean;
  nextScare: boolean;
  pause: boolean;
  toggleDock: boolean;
  radioNext: boolean;
  radioToggle: boolean;
  navLeft: boolean;
  navRight: boolean;
  confirm: boolean;
  back: boolean;
}

export interface GamepadFrameState {
  connected: boolean;
  brand: ControllerBrand;
  steer: number;
  throttle: number;
  justPressed: GamepadJustPressed;
}

const EMPTY_PRESSED: GamepadJustPressed = {
  scare: false,
  nitro: false,
  signature: false,
  hijack: false,
  prevScare: false,
  nextScare: false,
  pause: false,
  toggleDock: false,
  radioNext: false,
  radioToggle: false,
  navLeft: false,
  navRight: false,
  confirm: false,
  back: false,
};

function detectBrand(id: string): { brand: ControllerBrand; label: string } {
  const lower = id.toLowerCase();
  if (
    lower.includes('dualsense') ||
    lower.includes('0ce6') ||
    lower.includes('0df2') ||
    lower.includes('ps5')
  ) {
    return { brand: 'playstation', label: 'PlayStation DualSense' };
  }
  if (
    lower.includes('dualshock') ||
    lower.includes('sony') ||
    lower.includes('054c') ||
    lower.includes('playstation') ||
    lower.includes('wireless controller') ||
    lower.includes('ps4') ||
    lower.includes('ps3') ||
    lower.includes('sixaxis')
  ) {
    return { brand: 'playstation', label: 'PlayStation Controller' };
  }
  if (
    lower.includes('xbox') ||
    lower.includes('045e') ||
    lower.includes('xinput') ||
    lower.includes('microsoft')
  ) {
    return { brand: 'xbox', label: 'Xbox Controller' };
  }
  return { brand: 'generic', label: 'Gamepad Connected' };
}

function applyStickDeadzone(raw: number, deadzone = 0.15): number {
  const abs = Math.abs(raw);
  if (abs < deadzone) return 0;
  const norm = Math.min(1, (abs - deadzone) / (1 - deadzone));
  // Smooth progressive curve: precise lane weaving near center, full turn at edge
  const curved = 0.45 * norm + 0.55 * norm * norm;
  return Math.sign(raw) * curved;
}

function readButtonPressed(gp: Gamepad, idx: number, threshold = 0.35): boolean {
  const b = gp.buttons[idx];
  if (!b) return false;
  return b.pressed || b.value >= threshold;
}

function readTriggerValue(gp: Gamepad, btnIdx: number, fallbackAxisIdx?: number): number {
  const b = gp.buttons[btnIdx];
  if (b) {
    if (b.value > 0.05) return Math.min(1, b.value);
    if (b.pressed) return 1;
  }
  // Fallback for non-standard raw Linux/macOS DualShock/DualSense trigger axes (-1 released .. +1 pressed)
  if (gp.mapping !== 'standard' && fallbackAxisIdx !== undefined && gp.axes.length > fallbackAxisIdx) {
    const ax = gp.axes[fallbackAxisIdx];
    if (typeof ax === 'number' && !Number.isNaN(ax)) {
      const normalized = (ax + 1) * 0.5;
      if (normalized > 0.12) return Math.min(1, normalized);
    }
  }
  return 0;
}

class GamepadManager {
  private activeIndex: number | null = null;
  private info: ControllerInfo = {
    connected: false,
    brand: 'playstation',
    label: '',
    index: null,
  };
  private listeners = new Set<(info: ControllerInfo) => void>();
  private prevState: Record<string, boolean> = {};
  private initialized = false;

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    window.addEventListener('gamepadconnected', this.handleConnected);
    window.addEventListener('gamepaddisconnected', this.handleDisconnected);
    this.refreshActiveGamepad();
  }

  public getInfo(): ControllerInfo {
    return this.info;
  }

  public subscribe(listener: (info: ControllerInfo) => void): () => void {
    this.init();
    this.listeners.add(listener);
    listener(this.info);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitInfo(): void {
    for (const listener of this.listeners) {
      listener(this.info);
    }
  }

  private handleConnected = (e: GamepadEvent): void => {
    this.activeIndex = e.gamepad.index;
    const detected = detectBrand(e.gamepad.id);
    this.info = {
      connected: true,
      brand: detected.brand,
      label: detected.label,
      index: e.gamepad.index,
    };
    this.prevState = {};
    this.emitInfo();
  };

  private handleDisconnected = (e: GamepadEvent): void => {
    if (this.activeIndex === e.gamepad.index) {
      this.activeIndex = null;
      this.prevState = {};
      this.refreshActiveGamepad();
    }
  };

  private getActiveGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pads = navigator.getGamepads();
    if (!pads) return null;

    if (this.activeIndex !== null) {
      const active = pads[this.activeIndex];
      if (active && active.connected) {
        return active;
      }
    }

    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (gp && gp.connected) {
        this.activeIndex = gp.index;
        const detected = detectBrand(gp.id);
        if (!this.info.connected || this.info.index !== gp.index) {
          this.info = {
            connected: true,
            brand: detected.brand,
            label: detected.label,
            index: gp.index,
          };
          this.prevState = {};
          this.emitInfo();
        }
        return gp;
      }
    }

    if (this.info.connected) {
      this.activeIndex = null;
      this.info = {
        connected: false,
        brand: 'playstation',
        label: '',
        index: null,
      };
      this.prevState = {};
      this.emitInfo();
    }
    return null;
  }

  private refreshActiveGamepad(): void {
    this.getActiveGamepad();
  }

  public clearEdges(): void {
    const gp = this.getActiveGamepad();
    if (!gp) {
      this.prevState = {};
      return;
    }
    this.poll();
  }

  public poll(): GamepadFrameState {
    this.init();
    const gp = this.getActiveGamepad();
    if (!gp) {
      return {
        connected: false,
        brand: 'playstation',
        steer: 0,
        throttle: 0,
        justPressed: { ...EMPTY_PRESSED },
      };
    }

    // Standard W3C Gamepad mapping (DualSense PS5, DualShock 4 PS4, Xbox, Switch Pro):
    // 0: Cross (✕) / A      1: Circle (○) / B
    // 2: Square (□) / X     3: Triangle (△) / Y
    // 4: L1 / LB            5: R1 / RB
    // 6: L2 / LT            7: R2 / RT
    // 8: Create/Share       9: Options / Start
    // 10: L3                11: R3
    // 12: D-Pad Up          13: D-Pad Down
    // 14: D-Pad Left        15: D-Pad Right
    // 17: PS Touchpad Click

    const stickX = applyStickDeadzone(gp.axes[0] ?? 0, 0.15);
    const dpadLeft = readButtonPressed(gp, 14);
    const dpadRight = readButtonPressed(gp, 15);
    const dpadSteer = (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
    const steer = Math.max(-1, Math.min(1, dpadSteer !== 0 ? dpadSteer : stickX));

    // Analog triggers: R2 = Gas, L2 = Brake
    const gas = readTriggerValue(gp, 7, 4);
    const brake = readTriggerValue(gp, 6, 3);
    const throttle = Math.max(-1, Math.min(1, gas - brake));

    const cur: Record<string, boolean> = {
      scare: readButtonPressed(gp, 0) || readButtonPressed(gp, 11),
      nitro: readButtonPressed(gp, 1) || readButtonPressed(gp, 10),
      signature: readButtonPressed(gp, 2),
      hijack: readButtonPressed(gp, 3),
      prevScare: readButtonPressed(gp, 4),
      nextScare: readButtonPressed(gp, 5),
      pause: readButtonPressed(gp, 9),
      toggleDock: readButtonPressed(gp, 8) || readButtonPressed(gp, 17),
      radioNext: readButtonPressed(gp, 12),
      radioToggle: readButtonPressed(gp, 13),
      navLeft: dpadLeft || (gp.axes[0] ?? 0) < -0.62,
      navRight: dpadRight || (gp.axes[0] ?? 0) > 0.62,
      confirm: readButtonPressed(gp, 0),
      back: readButtonPressed(gp, 1),
    };

    const edge = (key: string): boolean => Boolean(cur[key] && !this.prevState[key]);

    const justPressed: GamepadJustPressed = {
      scare: edge('scare'),
      nitro: edge('nitro'),
      signature: edge('signature'),
      hijack: edge('hijack'),
      prevScare: edge('prevScare'),
      nextScare: edge('nextScare'),
      pause: edge('pause'),
      toggleDock: edge('toggleDock'),
      radioNext: edge('radioNext'),
      radioToggle: edge('radioToggle'),
      navLeft: edge('navLeft'),
      navRight: edge('navRight'),
      confirm: edge('confirm'),
      back: edge('back'),
    };

    this.prevState = cur;

    return {
      connected: true,
      brand: this.info.brand,
      steer,
      throttle,
      justPressed,
    };
  }

  /**
   * Triggers DualSense / DualShock / Xbox dual-rumble haptic feedback when supported.
   */
  public rumble(strongMagnitude: number, weakMagnitude: number, durationMs: number): void {
    const gp = this.getActiveGamepad();
    if (!gp) return;
    const actuator = gp.vibrationActuator as
      | {
          playEffect?: (
            type: string,
            params: {
              startDelay?: number;
              duration: number;
              weakMagnitude: number;
              strongMagnitude: number;
            },
          ) => Promise<string>;
        }
      | undefined;

    if (actuator && typeof actuator.playEffect === 'function') {
      try {
        void actuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.max(40, Math.min(600, durationMs)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
        });
      } catch {
        // Ignore browsers/controllers that decline rumble
      }
    }
  }
}

export const gamepadManager = new GamepadManager();

export interface ButtonGlyphs {
  scare: string;
  signature: string;
  hijack: string;
  nitro: string;
  prevScare: string;
  nextScare: string;
  gas: string;
  brake: string;
  pause: string;
  confirm: string;
  back: string;
  dock: string;
}

export function getControllerGlyphs(brand: ControllerBrand): ButtonGlyphs {
  if (brand === 'playstation') {
    return {
      scare: '✕',
      signature: '□',
      hijack: '△',
      nitro: '○',
      prevScare: 'L1',
      nextScare: 'R1',
      gas: 'R2',
      brake: 'L2',
      pause: 'OPTIONS',
      confirm: '✕',
      back: '○',
      dock: 'SHARE',
    };
  }
  if (brand === 'xbox') {
    return {
      scare: 'A',
      signature: 'X',
      hijack: 'Y',
      nitro: 'B',
      prevScare: 'LB',
      nextScare: 'RB',
      gas: 'RT',
      brake: 'LT',
      pause: 'MENU',
      confirm: 'A',
      back: 'B',
      dock: 'VIEW',
    };
  }
  return {
    scare: 'B1',
    signature: 'B3',
    hijack: 'B4',
    nitro: 'B2',
    prevScare: 'L1',
    nextScare: 'R1',
    gas: 'R2',
    brake: 'L2',
    pause: 'START',
    confirm: 'B1',
    back: 'B2',
    dock: 'SEL',
  };
}
