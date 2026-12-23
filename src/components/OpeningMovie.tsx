// The opening movie, played full-screen at launch while Boot loads the game behind it.
//
// It is loaded dynamically by Boot (never statically), so expo-video's native module is evaluated as one
// of Boot's named steps and a failure to load it only skips the movie, never the game. Tapping anywhere
// skips; the movie ending, a playback error, or a stall watchdog all finish it too, so nothing here can
// hold the title screen up for good.

import { useEventListener } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { GameSettings, parseSettings } from '../audio/settings';
import { readSettings } from '../audio/settingsFile';

const SOURCE = require('../../assets/opening.mp4');

/** The movie is 9.9 s; if it has not finished a little after that, it is stalled and the title takes over. */
const WATCHDOG_MS = 12_000;

/**
 * How the movie sounds under the player's settings: silent only when both the music and the effects are
 * off (the movie mixes the two, so either one on keeps it audible), at the louder of the two volumes.
 * On the web it is always muted: browsers refuse to autoplay a video with sound, and a frozen first
 * frame waiting for a tap that only skips would be worse than a silent movie.
 */
export function openingSound(
  settings: GameSettings,
  os: string = Platform.OS,
): { muted: boolean; volume: number } {
  const volumes = [settings.musicOn ? settings.music : 0, settings.effectsOn ? settings.effects : 0];
  return { muted: os === 'web' || volumes.every((v) => v === 0), volume: Math.max(...volumes) };
}

export default function OpeningMovie({ onDone }: { onDone: () => void }) {
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    onDone();
  }, [onDone]);

  const sound = useMemo(() => openingSound(parseSettings(readSettings())), []);
  const player = useVideoPlayer(SOURCE, (p) => {
    p.loop = false;
    p.muted = sound.muted;
    p.volume = sound.volume;
    p.play();
  });

  useEventListener(player, 'playToEnd', finish);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') finish();
  });

  useEffect(() => {
    const timer = setTimeout(finish, WATCHDOG_MS);
    return () => clearTimeout(timer);
  }, [finish]);

  return (
    <Pressable
      style={styles.screen}
      onPress={finish}
      accessibilityRole="button"
      accessibilityLabel="スキップ"
      testID="opening-movie"
    >
      <VideoView style={styles.video} player={player} contentFit="contain" nativeControls={false} />
      <View style={styles.skip} pointerEvents="none">
        <Text style={styles.skipText}>⏭</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  video: { flex: 1 },
  skip: {
    position: 'absolute',
    right: 24,
    bottom: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  skipText: { fontSize: 20, color: '#fff' },
});
