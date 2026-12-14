import Svg, { Defs, G, Mask, Path } from 'react-native-svg';

// Keep the native paths in sync with web/src/assets/chapuu-home.svg.
// The navigation preview compares the rendered paths with that file.
export function ChapuuHomeIcon({
  color,
  size,
}: {
  color: string;
  size: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Defs>
        <Mask id="chapuu-home-cut" x="0%" y="0%" width="100%" height="100%">
          <Path
            fill="white"
            d="M2 5.1C2 2.2 4.1 .7 6.9 1.6Q14.4 4 21.2 9.1C23.7 11 23.7 13 21.2 14.9Q14.4 20 6.9 22.4C4.1 23.3 2 21.8 2 18.9Q1.1 12 2 5.1Z"
          />
          <G transform="translate(12.7 12.7) rotate(-45)" fill="black">
            <Path d="M14 -1.3H.5Q-.6 -3.8 -3 -3.8H-7.1 a.85 .85 0 0 0 0 1.7h3.6a.625 .625 0 0 1 0 1.25H-7.6 a.85 .85 0 0 0 0 1.7h4.1a.625 .625 0 0 1 0 1.25h-3.6 a.85 .85 0 0 0 0 1.7H-3Q-.6 3.8 .5 1.3H14Z" />
            <Path d="M-14 -7.2H3.6Q.7 -4.7 -3.7 -5.2H-14Z" />
          </G>
        </Mask>
      </Defs>
      <Path fill={color} mask="url(#chapuu-home-cut)" d="M0 0h24v24H0z" />
    </Svg>
  );
}
