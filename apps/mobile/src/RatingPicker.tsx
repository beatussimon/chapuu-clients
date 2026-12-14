import { useEffect, useRef } from 'react';
import {
  View,
  Pressable,
  Text,
  Animated,
  Platform,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { Star } from 'lucide-react-native';
import Svg, { Circle, Ellipse, Path, G } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import {
  ratings,
  mouths,
  starEye,
  ratingPopMs,
} from '@chapuu/shared/reviewReactions';
import { useApp } from './AppState';

const labels = [
  'pickRating',
  'moodOne',
  'moodTwo',
  'moodThree',
  'moodFour',
  'moodFive',
] as const;
function Reaction({ score }: { score: number }) {
  const { motion } = useApp();
  const pop = useRef(new Animated.Value(motion ? 0 : 1)).current;
  useEffect(() => {
    if (!motion) {
      pop.setValue(1);
      return;
    }
    const animation = Animated.timing(pop, {
      toValue: 1,
      duration: ratingPopMs,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [motion, pop]);
  const inputRange = [0, 0.65, 1];
  return (
    <Animated.View
      testID={'reaction-' + score}
      accessible={false}
      style={{
        width: 32,
        height: 32,
        transform: [
          {
            translateY: pop.interpolate({
              inputRange,
              outputRange: [3, -1.5, 0],
            }),
          },
          {
            scale: pop.interpolate({ inputRange, outputRange: [0.7, 1.15, 1] }),
          },
        ],
      }}
    >
      <Svg width={32} height={32} viewBox="0 0 32 32">
        <Circle cx={16} cy={16} r={15} fill="#ffc442" />
        <G fill="#552709">
          {[10, 22].map((x) =>
            score === 5 ? (
              <Path key={x} transform={'translate(' + x + ',11)'} d={starEye} />
            ) : (
              <Ellipse
                key={x}
                cx={x}
                cy={12}
                rx={1.7}
                ry={score === 1 ? 1 : 2.3}
              />
            ),
          )}
          <Path
            d={mouths[score - 1]}
            fill={score === 5 ? '#552709' : 'none'}
            stroke="#552709"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </G>
      </Svg>
    </Animated.View>
  );
}
export function RatingPicker({
  score,
  onChange,
  disabled,
}: {
  score: number;
  onChange: (value: number) => void;
  disabled: boolean;
}) {
  const { t, muted, ink, dark, motion } = useApp();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 380 || fontScale > 1.15;
  return (
    <View
      style={{
        flexDirection: compact ? 'column' : 'row',
        alignItems: 'center',
        gap: compact ? 4 : 8,
      }}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('oStars')}
        style={{
          flexDirection: 'row',
          alignSelf: 'stretch',
          flex: compact ? undefined : 1,
        }}
      >
        {ratings.map(({ score: value }) => (
          <Pressable
            key={value}
            disabled={disabled}
            accessibilityRole="radio"
            aria-checked={value === score}
            accessibilityLabel={t('oStars') + ' ' + value}
            accessibilityHint={t(labels[value])}
            accessibilityState={{ checked: value === score, disabled }}
            style={({ pressed }) => ({
              minHeight: 48,
              flex: 1,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ scale: motion && pressed ? 0.88 : 1 }],
            })}
            onPress={() => {
              if (score === value) return;
              onChange(value);
              if (Platform.OS !== 'web')
                void Haptics.impactAsync(
                  Haptics.ImpactFeedbackStyle.Light,
                ).catch(() => {});
            }}
          >
            <Star
              color={value <= score ? (dark ? '#ffbd4a' : '#cb710b') : muted}
              fill={
                value <= score ? (dark ? '#ffbd4a' : '#f5a523') : 'transparent'
              }
              size={26}
              strokeWidth={1.8}
            />
          </Pressable>
        ))}
      </View>
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={t(labels[score])}
        style={{
          minHeight: compact ? 40 : 60,
          width: compact ? '100%' : 86,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: compact ? 'row' : 'column',
          gap: compact ? 10 : 5,
        }}
      >
        {score > 0 && <Reaction key={score} score={score} />}
        <Text
          style={{
            textAlign: 'center',
            fontSize: 13,
            color: score ? ink : muted,
            fontWeight: score ? '600' : '400',
            flexShrink: 1,
          }}
        >
          {t(labels[score])}
        </Text>
      </View>
    </View>
  );
}
