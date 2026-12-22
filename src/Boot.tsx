// The first thing drawn, before the game itself is loaded (issues #359, #361).
//
// App.tsx pulls in three.js, @react-three/fiber, expo-gl and every screen, so
// evaluating it is the slowest and riskiest part of starting up. While it was
// imported statically by index.ts, nothing at all was drawn until the whole
// graph had evaluated: on a device where that threw or never finished, the
// native splash screen stayed up for good and there was nothing to look at.
//
// Boot depends only on react, react-native and expo-splash-screen. It draws
// straight away, takes the splash screen down, and only then loads the game,
// one heavy module at a time, naming each step on screen before taking it.
// If a step throws — or takes the whole app down with it, as a native crash
// in a module's first evaluation would — the step on screen is the one that
// failed, so a startup failure can be read off the device.
//
// Loading is not the only place startup can fail: rendering App, and the
// effects it runs as it opens (the 3D canvas, the audio players), can throw
// too, and a release build has no error overlay to catch that — an uncaught
// error is a crash. So App is drawn inside an error boundary, and a global
// handler turns any other fatal JavaScript error into the same screen.

import * as SplashScreen from 'expo-splash-screen';
import { Component, ComponentType, ReactNode, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import LoadingScreen from './components/LoadingScreen';

// three's CommonJS entry (what Metro resolves `require('three')` to, and what
// @react-three/fiber/native requires) opens by calling process.emitWarning to
// announce its own deprecation. React Native's process shim has no such
// function, so on a device that call throws "undefined is not a function"
// while three is first evaluated and the game never starts (issue #363).
// The warning is only a notice; give it somewhere harmless to go. This runs
// when Boot is evaluated, before any step below loads three.
const processShim = (globalThis as { process?: { emitWarning?: unknown } }).process;
if (processShim && typeof processShim.emitWarning !== 'function') {
  processShim.emitWarning = () => undefined;
}

/**
 * The heavy modules App stands on, loaded one at a time before App itself so
 * that a failure names its module. Each is already in App's graph; loading it
 * here first only moves when it is evaluated, not what ends up in the bundle.
 */
const STEPS: readonly { label: string; load: () => Promise<unknown> }[] = [
  { label: 'three', load: () => import('three') },
  { label: 'fiber', load: () => import('@react-three/fiber/native') },
  { label: 'gl', load: () => import('expo-gl') },
  { label: 'svg', load: () => import('react-native-svg') },
  { label: 'audio', load: () => import('expo-audio') },
  { label: 'files', load: () => import('expo-file-system') },
  { label: 'game', load: () => import('../App') },
];

/** Lets the step just named reach the screen before the step itself runs. */
const paint = () => new Promise<void>((resolve) => setTimeout(resolve, 60));

type Loaded =
  | { kind: 'loading'; step: string }
  | { kind: 'ready'; App: ComponentType }
  | { kind: 'failed'; step: string; message: string };

const describe = (error: unknown) => {
  if (!(error instanceof Error)) return String(error);
  // The stack's first frames name the module that threw, which the message
  // alone often does not (issue #363: "undefined is not a function").
  const frames = error.stack?.split('\n').slice(1, 6).join('\n');
  return frames ? `${error.name}: ${error.message}\n${frames}` : `${error.name}: ${error.message}`;
};

/** Shows a startup failure instead of letting it take the app down (issue #361). */
class Boundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: unknown) {
    return { message: describe(error) };
  }

  render() {
    if (this.state.message !== null) return <Failure step="render" message={this.state.message} />;
    return this.props.children;
  }
}

function Failure({ step, message }: { step: string; message: string }) {
  return (
    <View style={styles.screen}>
      <Text style={styles.failureText}>{`起動に失敗しました（${step}）\n${message}`}</Text>
    </View>
  );
}

interface ErrorUtils {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
}

export default function Boot() {
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading', step: STEPS[0].label });
  const [fatal, setFatal] = useState<string | null>(null);

  useEffect(() => {
    // The splash screen has done its job once this screen is up: whatever
    // happens while the game loads, it must not come back or stay up.
    void SplashScreen.hideAsync().catch(() => undefined);

    // A fatal JavaScript error outside React's render (an effect, a timer, a
    // native callback) crashes a release build outright. Show it instead.
    const errorUtils = (globalThis as { ErrorUtils?: ErrorUtils }).ErrorUtils;
    const previous = errorUtils?.getGlobalHandler();
    errorUtils?.setGlobalHandler((error, isFatal) => {
      if (isFatal) setFatal(describe(error));
      else previous?.(error, isFatal);
    });

    let cancelled = false;
    void (async () => {
      for (const step of STEPS) {
        if (cancelled) return;
        setLoaded({ kind: 'loading', step: step.label });
        await paint();
        try {
          const module = await step.load();
          if (step.label === 'game' && !cancelled) {
            setLoaded({ kind: 'ready', App: (module as { default: ComponentType }).default });
          }
        } catch (error) {
          if (!cancelled) setLoaded({ kind: 'failed', step: step.label, message: describe(error) });
          return;
        }
      }
    })();
    return () => {
      cancelled = true;
      if (previous) errorUtils?.setGlobalHandler(previous);
    };
  }, []);

  if (fatal !== null) return <Failure step="fatal" message={fatal} />;
  if (loaded.kind === 'ready') {
    const App = loaded.App;
    return (
      <Boundary>
        <App />
      </Boundary>
    );
  }
  if (loaded.kind === 'failed') return <Failure step={loaded.step} message={loaded.message} />;
  const stepIndex = STEPS.findIndex((step) => step.label === loaded.step);
  return <LoadingScreen progress={stepIndex / STEPS.length} step={loaded.step} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F4FE',
    padding: 24,
  },
  failureText: {
    color: '#23405e',
    fontSize: 13,
    textAlign: 'left',
  },
});
