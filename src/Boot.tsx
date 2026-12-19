// The first thing drawn, before the game itself is loaded (issue #359).
//
// App.tsx pulls in three.js, @react-three/fiber, expo-gl and every screen, so
// evaluating it is the slowest and riskiest part of starting up. While it was
// imported statically by index.ts, nothing at all was drawn until the whole
// graph had evaluated: on a device where that threw or never finished, the
// native splash screen stayed up for good and there was nothing to look at.
//
// Boot depends only on react, react-native and expo-splash-screen. It draws
// straight away, takes the splash screen down, and only then loads App. If
// loading App fails, the error is shown on screen instead of leaving the
// splash up, so a startup failure can be read off the device.

import * as SplashScreen from 'expo-splash-screen';
import { ComponentType, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

type Loaded =
  | { kind: 'loading' }
  | { kind: 'ready'; App: ComponentType }
  | { kind: 'failed'; message: string };

export default function Boot() {
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });

  useEffect(() => {
    // The splash screen has done its job once this screen is up: whatever
    // happens while the game loads, it must not come back or stay up.
    void SplashScreen.hideAsync().catch(() => undefined);
    let cancelled = false;
    import('../App').then(
      (module) => {
        if (!cancelled) setLoaded({ kind: 'ready', App: module.default });
      },
      (error: unknown) => {
        if (!cancelled) {
          setLoaded({
            kind: 'failed',
            message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (loaded.kind === 'ready') {
    const App = loaded.App;
    return <App />;
  }
  return (
    <View style={styles.screen}>
      <Text style={styles.text}>
        {loaded.kind === 'loading' ? 'よみこみちゅう…' : `起動に失敗しました\n${loaded.message}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E6F4FE',
    padding: 24,
  },
  text: {
    color: '#23405e',
    fontSize: 16,
    textAlign: 'center',
  },
});
