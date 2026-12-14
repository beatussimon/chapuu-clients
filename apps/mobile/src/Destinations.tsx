import { View, Text, Pressable, useWindowDimensions } from 'react-native';
import Svg, { Path, G, Circle, Ellipse } from 'react-native-svg';
import { useApp } from './AppState';
import type { Kind } from './discoveryData';

function Illustration({ food }: { food: boolean }) {
  const edge = '#16332e';
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 88">
      <Ellipse cx={50} cy={80} rx={39} ry={4} fill="#0002" />
      <G
        stroke={edge}
        strokeWidth={2.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {food ? (
          <G transform="rotate(9 50 45)">
            <Path d="M10 57H89Q86 77 75 77H25Q13 76 10 57" fill="#ffad48" />
            <Path d="M12 47H85Q95 52 88 62H12Q4 58 12 47Z" fill="#9b512f" />
            <Path d="M9 43H90L72 52L59 63L42 52H9Z" fill="#ffda45" />
            <Path d="M10 34H88Q96 42 84 47H17Q6 46 10 34Z" fill="#ff6345" />
            <Path
              d="M8 33Q1 48 15 41T35 42T56 41T75 41T92 33Z"
              fill="#a1dc5c"
            />
            <Path d="M9 35C9 -2 89 -4 90 35Z" fill="#ffb84d" />
            <Path
              d="M22 24L26 21M36 17L39 19M52 14L55 14M64 22L67 19M76 25L78 26M45 26L48 25"
              stroke="#fff5cb"
              strokeWidth={3}
            />
          </G>
        ) : (
          <G transform="rotate(-8 50 45)">
            <Path
              d="M33 49Q4 19 18 11Q24 8 32 20Q27 -2 42 3Q51 8 49 37Z"
              fill="#bcea68"
            />
            <Path d="M32 18L40 42" stroke="#4b8546" />
            <Path d="M52 50L59 10Q67 0 76 10L66 48Z" fill="#fff3cf" />
            <Path d="M57 14L60 5L78 9L76 18Z" fill="#ff7048" />
            <Circle cx={48} cy={32} r={14} fill="#ff774f" />
            <Path
              d="M43 20L49 17L48 12L52 18L57 19L52 22Z"
              fill="#15aa73"
              strokeWidth={1.4}
            />
            <Path d="M11 33L91 34L82 76H23Z" fill="#19c98e" />
            <Path d="M9 33H93V42H9Z" fill="#5ee2ac" />
            <Path
              d="M31 52L34 66M44 52L45 66M58 52L57 66M71 52L68 66"
              strokeWidth={4}
            />
            <Path d="M19 37L35 12M82 37L66 12" strokeWidth={5} />
          </G>
        )}
      </G>
    </Svg>
  );
}

export function Destinations({ go }: { go: (kind: Kind) => void }) {
  const { dark, ink, t, motion } = useApp();
  const { width, height, fontScale } = useWindowDimensions();
  const small = width < 375,
    compact = height < 670;
  const vertical = fontScale > 1.22;
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 18 }}>
      {(['restaurants', 'stores'] as const).map((key) => {
        const food = key === 'restaurants';
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            onPress={() => go(key)}
            style={({ pressed }) => ({
              flex: 1,
              borderRadius: 21,
              minHeight: compact ? 66 : small ? 82 : 90,
              backgroundColor: food
                ? dark
                  ? '#38251c'
                  : '#ffead4'
                : dark
                  ? '#13332b'
                  : '#d6f6e9',
              overflow: 'hidden',
              opacity: pressed ? 0.83 : 1,
              transform: [{ scale: pressed && motion ? 0.975 : 1 }],
            })}
          >
            <Text
              style={{
                paddingTop: 13,
                paddingHorizontal: 14,
                color: ink,
                fontWeight: '800',
                fontSize: small ? 15 : 17,
                letterSpacing: -0.35,
              }}
            >
              {t(key)}
            </Text>
            <View
              style={{
                height: vertical ? 58 : compact ? 41 : small ? 51 : 58,
                marginTop: vertical ? 0 : compact ? -6 : -4,
                marginRight: 6,
                width: small ? 70 : 82,
                alignSelf: 'flex-end',
              }}
            >
              <Illustration food={food} />
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
