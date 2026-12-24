// Drives the whole app (App.tsx) the way a player does, for the scenario tests (issue #340): its screens, buttons,
// match and physics are the real ones, rendered with react-native-web in jsdom. Only what jsdom cannot run is stood in
// for: the 3D scene (its frame loop is `frames` here, stepping the same physics and calling the same onSettled), the
// pull and the pitch fan (their callbacks are called with the aim a pull would make), sound, pictures, and Firebase
// (an in-memory room server, ./fakeFirebase, never the real project).
//
// Import this module first in a test file, before anything that imports App: its jest.mock calls set the stand-ins up.

import { jest } from '@jest/globals';
import { ComponentType, act } from 'react';
import { Root, createRoot } from 'react-dom/client';

import type { SceneView } from '../../components/KubbScene';
import type { PullAim, StandDrag } from '../../components/PullToThrow';
import type { Aim } from '../../game/court';
import type { Match } from '../../game/Match';
import type { Spot } from '../../game/rules';

/** What the stand-ins were last handed by the app: the scene's world and callbacks, and the input layers' callbacks. */
export const mockUi: {
  scene: {
    world: Match['world'];
    view: () => SceneView;
    onSettled: () => void;
    /** Who the scene was last handed to draw throwing, by character id. */
    throwerId: string | null;
  } | null;
  pull: { onRelease: (aim: PullAim) => void; onGrip: (held: boolean) => void; grab: (x: number, y: number) => StandDrag | null } | null;
  pitch: { pitch: number; onChange: (pitch: number) => void } | null;
  place: { onPick: (x: number, y: number) => void } | null;
  /** Where a tap on the court lands, as the scene's raycast would say. */
  ground: Spot;
  matches: Match[];
  /** The buzzes the app asked for, in order, as `selection`, `impact:medium`, `notification:success` and so on. */
  haptics: string[];
  /** What the app last copied to the clipboard, or null. */
  copied: string | null;
} = { scene: null, pull: null, pitch: null, place: null, ground: { x: 0, z: -2 }, matches: [], haptics: [], copied: null };

jest.mock('react-native', () => jest.requireActual('react-native-web'));
jest.mock('react-native-svg', () => {
  const none = () => null;
  return new Proxy({ __esModule: true } as Record<string | symbol, unknown>, { get: (t, k) => (k in t ? t[k] : none) });
});
jest.mock('@react-three/fiber/native', () => ({ Canvas: () => null, useFrame: () => {}, useThree: () => ({}) }));
jest.mock('expo-font', () => ({ useFonts: () => [true, null] }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('../../components/stagePictures', () => ({
  STAGE_PICTURES: new Proxy({}, { get: () => ({ uri: 'stage.png' }) }),
  loadStagePictures: async () => {},
}));
jest.mock('../../components/characterPictures', () => ({
  characterPicture: () => ({ uri: 'face.png' }),
  loadCharacterPictures: async () => {},
}));
jest.mock('../../components/thrower/loadModels', () => ({ loadModels: async () => {} }));
// The settings, kept in memory as the device would keep them in a file: a toggle pressed in a scenario
// really changes them, and the app re-renders as it does on the device. `AppDriver.open` resets them.
jest.mock('../../audio/sound', () => {
  const actual = jest.requireActual<typeof import('../../audio/settings')>('../../audio/settings');
  let settings = actual.DEFAULT_SETTINGS;
  const listeners = new Set<() => void>();
  return {
    playEffect: () => {},
    playMusic: () => {},
    startAudio: () => {},
    getSettings: () => settings,
    setSettings: (next: typeof settings) => {
      settings = next;
      for (const l of listeners) l();
    },
    subscribeSettings: (l: () => void) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    resetSettings: () => {
      settings = actual.DEFAULT_SETTINGS;
      for (const l of listeners) l();
    },
  };
});
jest.mock('../../audio/useGameAudio', () => {
  const { useSyncExternalStore } = jest.requireActual<typeof import('react')>('react');
  const sound = jest.requireMock<{ getSettings: () => unknown; subscribeSettings: (l: () => void) => () => void }>(
    '../../audio/sound',
  );
  return {
    useGameAudio: () => {},
    useSettings: () => useSyncExternalStore(sound.subscribeSettings, sound.getSettings),
  };
});
// The buzz in the hand, recorded instead of felt.
jest.mock('expo-haptics', () => {
  const record = (what: string) => async () => {
    jest.requireActual<typeof import('./appDriver')>('./appDriver').mockUi.haptics.push(what);
  };
  return {
    ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy', Soft: 'soft', Rigid: 'rigid' },
    NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
    selectionAsync: record('selection'),
    impactAsync: (style: string) => record(`impact:${style}`)(),
    notificationAsync: (type: string) => record(`notification:${type}`)(),
  };
});
// The clipboard, recorded instead of written.
jest.mock('expo-clipboard', () => ({
  setStringAsync: async (text: string) => {
    jest.requireActual<typeof import('./appDriver')>('./appDriver').mockUi.copied = text;
    return true;
  },
}));
// The favorite team, kept in memory as the device would keep it in a file.
jest.mock('../../game/favoriteFile', () => {
  let text: string | null = null;
  return { readFavoriteFile: () => text, writeFavoriteFile: (t: string) => void (text = t) };
});
jest.mock('../../components/KubbScene', () => ({
  KubbScene: (props: {
    world: Match['world'];
    view: () => SceneView;
    onSettled: () => void;
    thrower: { id: string } | null;
    throwerOnScreen: { current: unknown };
    groundAt: { current: unknown };
  }) => {
    const { mockUi: ui } = jest.requireActual<typeof import('./appDriver')>('./appDriver');
    ui.scene = { world: props.world, view: props.view, onSettled: props.onSettled, throwerId: props.thrower?.id ?? null };
    // The thrower fills a 100 px box at the left, a centimetre a pixel; the court is wherever `ground` says.
    props.throwerOnScreen.current = { left: 0, right: 100, top: 0, bottom: 100, metresPerPixel: 0.01 };
    props.groundAt.current = () => ui.ground;
    return null;
  },
}));
/**
 * An input layer that hands the driver its callbacks while it is on screen, and takes them back as it goes: the driver
 * can only pull, set the pitch or pick a spot when the app shows the layer for it.
 */
function mockLayer<K extends 'pull' | 'pitch' | 'place'>(key: K) {
  return function Layer(props: NonNullable<(typeof mockUi)[K]>) {
    const { useLayoutEffect } = jest.requireActual<typeof import('react')>('react');
    const ui = jest.requireActual<typeof import('./appDriver')>('./appDriver').mockUi;
    useLayoutEffect(() => {
      ui[key] = props;
      return () => void (ui[key] = null);
    });
    return null;
  };
}
jest.mock('../../components/PullToThrow', () => ({
  ...jest.requireActual<object>('../../components/PullToThrow'),
  PullToThrow: mockLayer('pull'),
}));
jest.mock('../../components/PitchControl', () => ({ PitchControl: mockLayer('pitch') }));
jest.mock('../../components/PlaceOnCourt', () => ({ PlaceOnCourt: mockLayer('place') }));
// Every match the app makes, to find the one on screen by its world.
jest.mock('../../game/Match', () => {
  const actual = jest.requireActual<typeof import('../../game/Match')>('../../game/Match');
  class Recorded extends actual.Match {
    constructor(...args: ConstructorParameters<typeof actual.Match>) {
      super(...args);
      jest.requireActual<typeof import('./appDriver')>('./appDriver').mockUi.matches.push(this);
    }
  }
  return { ...actual, Match: Recorded };
});
jest.mock('../../online/config', () => ({
  ...jest.requireActual<object>('../../online/config'),
  FIREBASE_SETUP: { kind: 'ready', options: { projectId: 'demo-kubb' } },
  EMULATOR_HOST: null,
}));
// What online play loads in place of Firebase (jest runs no dynamic import()).
jest.mock('../../online/load', () => ({ online: async () => jest.requireActual('./fakeFirebase') }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** One frame of the scene, s. */
const FRAME = 1 / 60;
const FRAME_MS = 1000 / 60;
/** Frames played between renders. */
const BATCH = 6;

/** Deterministic PRNG (mulberry32) for Math.random, so a scenario plays the same every run. */
export function seedRandom(seed: number): void {
  let a = seed >>> 0;
  jest.spyOn(Math, 'random').mockImplementation(() => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}

export class AppDriver {
  readonly host: HTMLElement;
  private readonly root: Root;
  /** Called as a throw comes to rest, before the app hears of it: the pieces lie where the physics left them. */
  beforeSettle: (() => void) | null = null;
  /** Called after every frame: another device's own frame, say. */
  everyFrame: (() => void) | null = null;

  private constructor() {
    this.host = document.createElement('div');
    document.body.appendChild(this.host);
    this.root = createRoot(this.host);
  }

  /** Opens the app on its title menu. Call with fake timers on. */
  static async open(): Promise<AppDriver> {
    mockUi.scene = mockUi.pull = mockUi.pitch = mockUi.place = null;
    mockUi.matches.length = 0;
    mockUi.haptics.length = 0;
    mockUi.copied = null;
    jest.requireMock<{ resetSettings: () => void }>('../../audio/sound').resetSettings();
    const d = new AppDriver();
    const App = jest.requireActual<{ default: ComponentType }>('../../../App').default;
    await act(async () => d.root.render(<App />));
    await d.settle();
    return d;
  }

  close(): void {
    act(() => this.root.unmount());
    this.host.remove();
  }

  /** Lets promises (the asset loads, the fake server) and the effects they start run out. */
  async settle(): Promise<void> {
    for (let i = 0; i < 5; i++) await act(async () => {});
  }

  /** Everything on screen as one string of text. */
  get text(): string {
    return this.host.textContent ?? '';
  }

  /** Whether a button or text saying exactly `label` (or with that accessibility label) is on screen. */
  has(label: string): boolean {
    return this.find(label) !== null;
  }

  /** The innermost element saying exactly `label`, or with it as its accessibility label or test id. */
  find(label: string): HTMLElement | null {
    const all = [...this.host.querySelectorAll<HTMLElement>('*')];
    const byId = all.find((el) => el.getAttribute('data-testid') === label);
    if (byId) return byId;
    const byAria = all.find((el) => el.getAttribute('aria-label') === label);
    if (byAria) return byAria;
    const saying = all.filter((el) => (el.textContent ?? '').replace(/\s+/g, '') === label.replace(/\s+/g, ''));
    return saying.find((el) => ![...el.children].some((c) => saying.includes(c as HTMLElement))) ?? null;
  }

  /** Presses the button saying `label` (its text, accessibility label or test id), as a tap does. */
  async press(label: string): Promise<void> {
    const at = this.find(label);
    if (!at) throw new Error(`no 「${label}」 on screen: ${this.text}`);
    const button = at.closest('[role="button"], [tabindex]') ?? at;
    if (button.getAttribute('aria-disabled') === 'true') throw new Error(`「${label}」 is disabled`);
    await act(async () => void button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
    await this.settle();
  }

  /** Types `text` into the field labelled `label`. */
  async type(label: string, text: string): Promise<void> {
    const input = this.host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`);
    if (!input) throw new Error(`no field ${label}`);
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      set.call(input, text);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await this.settle();
  }

  /** The match drawn on screen: the game, or the practice while it is open. */
  get match(): Match {
    const world = mockUi.scene?.world;
    const found = mockUi.matches.find((m) => m.world === world);
    if (!found) throw new Error('no match on screen');
    return found;
  }

  /** Who the scene draws throwing, by character id. */
  get throwerId(): string | null {
    return mockUi.scene?.throwerId ?? null;
  }

  /**
   * Lets `ms` go by as the screen would: the clock (the computer's pauses, the result's delay) and, each frame, the
   * physics, settling a throw that comes to rest just as the scene does, unless the match is paused under the menu.
   */
  async frames(ms: number): Promise<void> {
    // A few frames to each render: what the frames change shows on screen at most BATCH frames late.
    for (let t = 0; t < ms; t += FRAME_MS * BATCH) {
      await act(async () => {
        for (let i = 0; i < BATCH; i++) {
          jest.advanceTimersByTime(FRAME_MS);
          const scene = mockUi.scene;
          if (scene && !scene.view().paused && scene.world.step(FRAME)) {
            this.beforeSettle?.();
            scene.onSettled();
          }
          this.everyFrame?.();
        }
      });
    }
    await this.settle();
  }

  /** Lets frames go by until `done`, for at most `ms`. */
  async until(done: () => boolean, ms = 60_000, what = 'the wait'): Promise<void> {
    for (let t = 0; t < ms && !done(); t += 100) await this.frames(100);
    if (!done()) throw new Error(`${what} never ended: ${this.text}`);
  }

  /**
   * Throws as a player does: drags the thrower to `aim.x`, sets the pitch on the fan, presses and pulls for the power
   * and direction, and lets go. The baton then flies on the app's own physics, scattered by the app's own spread.
   */
  async throwAim(aim: Aim): Promise<void> {
    const shown = <T,>(layer: T | null, what: string): T => {
      if (!layer) throw new Error(`no ${what} on screen: ${this.text}`);
      return layer;
    };
    await act(async () => {
      const drag = shown(mockUi.pull, 'pull layer').grab(50, 50);
      if (!drag) throw new Error('the thrower could not be grabbed');
      drag.move((aim.x - this.match.world.standingAt) / 0.01);
      drag.end();
    });
    await act(async () => shown(mockUi.pitch, 'pitch fan').onChange(aim.pitch));
    await act(async () => shown(mockUi.pull, 'pull layer').onGrip(true));
    await act(async () => {
      const pull = shown(mockUi.pull, 'pull layer');
      pull.onRelease({ power: aim.power, yaw: aim.yaw });
      pull.onGrip(false);
    });
    await this.settle();
  }

  /** Throws and watches the throw come to rest. */
  async throwAndWatch(aim: Aim): Promise<void> {
    await this.throwAim(aim);
    await this.until(() => this.match.phase !== 'flying', 15_000, 'the throw');
  }

  /** Picks the court spot `at` for a penalty kubb, as a tap there does. */
  async pickSpot(at: Spot): Promise<void> {
    mockUi.ground = at;
    const place = mockUi.place;
    if (!place) throw new Error(`no spot to pick: ${this.text}`);
    await act(async () => place.onPick(0, 0));
    await this.settle();
  }
}
