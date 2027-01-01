import Svg, { Path } from 'react-native-svg';

/**
 * The guiding hand: candidate C 「タッチする手」 from the hand-drawn set in
 * docs/guide-hand-candidates/ (PR #430) — an index finger reaching up to the right with a touch
 * arc at its tip, in a thick dark-brown hand-drawn outline with a pale skin fill. Drawn here
 * rather than borrowed from an emoji font. Used wherever a hand shows the move — the practice's
 * pull and slide, and the first throw's guide in a match; the callers animate it.
 */
export function GuideHand({ size = 44 }: { size?: number }) {
  const skin = '#ffe3c2';
  const line = '#4a2f1d';
  const common = {
    stroke: line,
    strokeWidth: 4.4,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path
        d="M6.4 27.5C5.8 28.4 5 29 4.6 29.9C4.2 30.9 4 32.1 3.9 33.1C3.8 34.2 4 35.1 4 36.3C4.1 37.4 4.1 38.7 4.1 39.9C4.2 41 4.1 41.9 4.2 43C4.3 44.1 4.4 45.5 4.6 46.6C4.8 47.7 5.1 48.6 5.6 49.6C6 50.6 6.8 51.8 7.4 52.7C8.1 53.6 8.8 54.2 9.6 55C10.5 55.7 11.6 56.4 12.6 57C13.7 57.6 14.9 58 15.9 58.4C17 58.8 17.8 59.1 18.9 59.4C20 59.8 21.3 60.3 22.4 60.5C23.5 60.7 24.5 60.8 25.6 60.5C26.7 60.3 27.9 59.5 29 59.1C30 58.8 30.8 58.5 31.9 58.2C32.9 57.9 34.3 57.7 35.4 57.4C36.5 57.1 37.3 56.9 38.4 56.6C39.5 56.3 40.9 56 41.9 55.6C43 55.3 43.9 55.1 44.7 54.6C45.5 54 46.4 53.2 46.8 52.3C47.3 51.4 47.5 50.2 47.4 49.2C47.3 48.3 47 47.4 46.4 46.6C45.8 45.8 44.6 45 43.7 44.6C42.8 44.1 41.3 44.4 40.7 43.9C40.1 43.4 39.9 42.4 40.1 41.6C40.3 40.7 41.2 39.9 41.8 39C42.3 38 43.1 36.9 43.6 35.9C44.2 34.9 44.7 34.1 45.2 33.2C45.8 32.2 46.4 31 46.9 30C47.5 29 47.9 28.2 48.4 27.2C49 26.2 49.6 25.1 50.2 24.1C50.8 23 51.5 21.9 51.9 20.9C52.4 19.9 52.8 19 52.8 18C52.8 16.9 52.5 15.6 52.1 14.6C51.6 13.7 50.9 12.9 50 12.4C49.2 11.8 47.8 11.4 46.7 11.3C45.7 11.3 44.7 11.5 43.8 12C42.9 12.5 42 13.5 41.3 14.3C40.6 15.2 40.2 16 39.7 17C39.1 18 38.3 19.1 37.7 20.1C37.1 21 36.6 21.8 36 22.7C35.4 23.6 34.8 25 33.9 25.6C33.1 26.2 31.8 26.6 31 26.3C30.2 26 29.9 24.6 29 24C28.1 23.3 26.8 22.5 25.7 22.3C24.6 22.1 23.4 22.4 22.4 22.6C21.3 22.8 20.3 23.7 19.5 23.7C18.6 23.6 18.2 22.6 17.3 22.1C16.3 21.7 14.8 21.1 13.7 21C12.6 21 11.6 21.3 10.7 21.9C9.8 22.4 9 23.5 8.3 24.4C7.6 25.4 7 26.6 6.4 27.5z"
        fill={skin}
        {...common}
      />
      {/* The curled fingers' creases. */}
      <Path d="M30.3 31.1L27.2 36.5" fill="none" {...common} />
      <Path d="M18.8 28.1L15.7 33.5" fill="none" {...common} />
      {/* The touch arc at the fingertip. */}
      <Path d="M37.5 6.8A14.1 14.1 0 0 1 60.4 20.0" fill="none" {...common} />
    </Svg>
  );
}
