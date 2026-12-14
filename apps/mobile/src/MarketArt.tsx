import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  View,
  StyleSheet,
  AppState,
} from 'react-native';
import { useIsFocused } from 'expo-router';
import Svg, { G, Path, Circle, Ellipse } from 'react-native-svg';
import { useApp } from './AppState';

// A single native clock keeps the printed bag, its shadow and the sparkles in sync.
function useBagMotion() {
  const { motion } = useApp();
  const focused = useIsFocused();
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!motion || !focused) return;
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: 4800,
        easing: Easing.linear,
        isInteraction: false,
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    function play() {
      loop.reset();
      loop.start();
    }
    if (!AppState.currentState || AppState.currentState === 'active') play();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') play();
      else loop.stop();
    });
    return () => {
      sub.remove();
      loop.stop();
      phase.setValue(0);
    };
  }, [motion, focused, phase]);
  const inputRange = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
  const ease = Easing.inOut(Easing.sin);
  const move = (outputRange: number[]) =>
    phase.interpolate({ inputRange, outputRange });
  const lift = phase.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: [0, -11, 0, -8, 0],
    easing: ease,
  });
  const sway = phase.interpolate({
    inputRange: [0, 0.25, 0.5, 0.75, 1],
    outputRange: ['0deg', '-2.8deg', '0deg', '2.4deg', '0deg'],
    easing: ease,
  });
  return {
    bag: { transform: [{ translateY: lift }, { rotate: sway }] },
    shadow: {
      transform: [
        { scaleX: move([1, 0.94, 0.88, 0.94, 1, 0.96, 0.91, 0.96, 1]) },
      ],
      opacity: move([1, 0.82, 0.65, 0.82, 1, 0.87, 0.74, 0.87, 1]),
    },
    sparks: {
      transform: [{ translateY: move([0, 3, 5, 1, -3, -6, -8, -5, 0]) }],
      opacity: move([1, 0.88, 0.7, 0.85, 1, 0.8, 0.65, 0.88, 1]),
    },
  };
}

// Draw the fork mark and lettering as one-color ink in the tilted front panel.
// Outlined letters keep the print independent of device fonts and text scaling.
function BagPrint({ ink }: { ink: string }) {
  return (
    <G
      transform="translate(121 228) rotate(5) scale(0.93)"
      fill={ink}
      stroke="none"
    >
      <Path
        transform="scale(0.11)"
        d="M21 146 Q21 46 35 30 Q49 9 76 18 Q123 33 188 75 L116 153 Q98 146 83 160 L55 188 Q49 194 55 198 Q60 202 66 196 L90 172 Q97 168 95 177 L69 204 Q64 209 69 213 Q74 217 80 211 L104 187 Q112 182 110 191 L84 218 Q79 223 84 227 Q89 230 96 225 L122 198 Q134 185 128 163 L208 89 Q244 111 242 134 Q238 165 116 227 Q69 256 44 242 Q27 234 23 176 Q42 154 54 157 Q75 164 91 133 Q110 101 129 53Z"
      />
      <G transform="translate(31 6)" fillRule="evenodd">
        <Path d="M13.7 1.4 L12 5 Q10.5 4 8.5 4 C4 4 4 12 8.5 12 Q10.7 12 12.5 11 L13.3 15 Q11.4 16.3 8 16.3 C-2.4 16.3 -2.4 -.3 8.4 -.3 Q11.3 -.3 13.7 1.4Z" />
        <Path d="M16 0H20.6V5.9H25.6V0H30.2V16H25.6V10H20.6V16H16Z" />
        <Path
          fillRule="evenodd"
          d="M32 16L37.6 0H43.4L49 16H44L43.2 13H37.7L36.9 16ZM38.8 9.3H42.1L40.5 3.7Z"
        />
        <Path
          fillRule="evenodd"
          d="M51 0H58.5C66.7 0 66.7 11.2 58.5 11.2H55.6V16H51ZM55.6 3.6V7.6H57.7C60.6 7.6 60.6 3.6 57.7 3.6Z"
        />
        {[66.5, 83].map((x) => (
          <Path
            key={x}
            transform={'translate(' + x + ' 0)'}
            d="M0 0H4.7V9.6C4.7 13.2 9.5 13.2 9.5 9.6V0H14.2V9.6C14.2 18.6 0 18.6 0 9.6Z"
          />
        ))}
      </G>
    </G>
  );
}
const star = 'M0 -13 Q1 -2 11 0 Q1 2 0 13 Q-1 2 -11 0 Q-1 -2 0 -13Z';
export function MarketArt({ height }: { height: number }) {
  const { dark } = useApp();
  const { bag, shadow, sparks } = useBagMotion();
  const mint = dark ? '#4de5b4' : '#09c592',
    edge = dark ? '#0b0b0b' : '#123a32';
  const lime = dark ? '#cff57c' : '#b6e963';
  const sun = '#ffb659';
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ height }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 400 340">
        <Path
          d="M-60 232 C53 255 124 95 57 119 S77 296 237 235 S375 97 425 161"
          fill="none"
          stroke={dark ? '#1b4236' : '#cceee3'}
          strokeWidth={2.5}
          strokeDasharray="5 9"
          strokeLinecap="round"
        />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, shadow]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 340">
          <Ellipse
            cx={199}
            cy={305}
            rx={125}
            ry={9}
            fill={dark ? '#132620' : '#ddf5ed'}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, bag]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 340">
          <G
            stroke={edge}
            strokeWidth={3.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            {/* Fold and rear handle */}
            <Path d="M95 144 L131 125 302 144 268 164Z" fill="#098561" />
            <Path
              d="M162 138 Q181 30 240 138"
              fill="none"
              stroke={mint}
              strokeWidth={9}
            />
            {/* A scored loaf */}
            <G transform="rotate(-23 150 132)">
              <Path
                d="M123 174 Q119 104 128 56 Q133 25 153 26 Q177 27 175 63 L168 176Z"
                fill={sun}
              />
              <Path
                d="M131 69 Q145 53 158 58 M130 101 Q144 85 157 90 M129 133 Q142 117 156 121"
                stroke="#ffe6af"
                strokeWidth={9}
                fill="none"
              />
            </G>
            {/* Greens */}
            <Path
              d="M207 164 C207 143 175 130 168 88 C165 67 181 65 190 78 C186 35 224 30 229 71 C252 39 267 73 247 95 Q277 84 258 119 L233 165Z"
              fill={lime}
            />
            <Path
              d="M212 78 L219 150 M193 98 L215 115 234 88 M221 132 L243 114"
              stroke="#357d50"
              strokeWidth={3}
              fill="none"
            />
            {/* Bottle */}
            <G transform="rotate(23 275 119)">
              <Path
                d="M258 68 L258 101 Q237 114 237 130 L237 191 313 191 313 130 Q313 111 291 101 L291 68Z"
                fill="#f7f0d9"
              />
              <Path
                d="M255 72 L255 57 Q255 53 260 53 L289 53 Q294 53 294 57 L294 72Z"
                fill="#ff825d"
              />
              <Path d="M237 133 H313 V174 H237Z" fill="#ff825d" />
            </G>
            {/* Tomato */}
            <Circle cx={176} cy={139} r={36} fill="#ff7656" />
            <Path
              d="M175 115 L156 116 168 106 165 96 178 104 190 97 187 109 198 117 181 115 175 123Z"
              fill="#1ca76c"
              strokeWidth={2.6}
            />
            {/* Paper bag */}
            <Path
              d="M95 144 L268 159 302 144 285 276 254 301 113 288Z"
              fill="#098565"
            />
            <Path d="M95 144 L268 159 254 301 113 288Z" fill={mint} />
            <Path
              d="M289 164 L274 260 285 276 M274 260 L254 301"
              fill="none"
              stroke="#085a44"
              strokeWidth={2.8}
            />
            <Path
              d="M143 173 C138 226 215 232 219 180"
              stroke={edge}
              strokeWidth={7}
              fill="none"
            />
            <Circle cx={143} cy={173} r={5} fill={edge} />
            <Circle cx={219} cy={180} r={5} fill={edge} />
            <BagPrint ink={edge} />
            <Path
              d="M131 268 L151 270 M132 276 L163 279"
              stroke="#078362"
              fill="none"
              strokeWidth={3}
            />
            {/* Orange and leaf */}
            <Circle cx={288} cy={267} r={39} fill={sun} />
            <Path
              d="M289 234 Q283 215 257 215 Q261 235 289 234 Q298 206 325 215 Q319 233 289 234"
              fill={lime}
            />
            <Path
              d="M275 250 Q267 253 266 263"
              fill="none"
              stroke="#ffebc0"
              strokeWidth={5}
            />
          </G>
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, sparks]}>
        <Svg width="100%" height="100%" viewBox="0 0 400 340">
          <Path d={star} transform="translate(63 76) scale(1.2)" fill={mint} />
          <Path d={star} transform="translate(342 184)" fill={sun} />
          <Path d={star} transform="translate(82 268) scale(.69)" fill={lime} />
          <Path
            d="M298 38 l9 -13 M317 45 l18 -7 M79 158 l-12 -8"
            stroke={mint}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <Circle cx={56} cy={245} r={4} fill={sun} />
          <Circle cx={246} cy={28} r={3} fill={mint} />
        </Svg>
      </Animated.View>
    </View>
  );
}
