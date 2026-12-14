import { useRef, useEffect } from 'react';
import { Animated, StyleSheet, Easing, Platform } from 'react-native';
import { Check } from 'lucide-react-native';
import { useApp } from './AppState';

// Home fetches and renders under the transition as soon as the save succeeds.
export function WelcomePulse({ done }: { done: () => void }) {
  const { bg, ink, accent, t } = useApp();
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(phase, {
      toValue: 1,
      duration: 940,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    run.start(({ finished }) => {
      if (finished) done();
    });
    return () => run.stop();
  }, [phase, done]);
  const curve = (inputRange: number[], outputRange: number[]) =>
    phase.interpolate({ inputRange, outputRange });
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: bg,
          justifyContent: 'center',
          alignItems: 'center',
          gap: 28,
          opacity: curve([0, 0.7, 1], [1, 1, 0]),
        },
      ]}
    >
      <Animated.View
        style={{
          width: 86,
          height: 86,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 50,
          backgroundColor: accent,
          transform: [
            {
              scale: curve([0, 0.25, 0.37, 0.68, 1], [0.48, 1.09, 1, 1, 1.22]),
            },
          ],
        }}
      >
        {[0, 0.13].map((d) => (
          <Animated.View
            key={d}
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: 50,
                borderWidth: 1.6,
                borderColor: accent,
                opacity: curve(
                  [0, 0.13 + d, 0.25 + d, 0.67 + d],
                  [0, 0, 0.65, 0],
                ),
                transform: [
                  { scale: curve([0, 0.13 + d, 0.67 + d], [1, 1, 1.65]) },
                ],
              },
            ]}
          />
        ))}
        <Animated.View
          style={{
            opacity: curve([0, 0.1, 0.28], [0, 0, 1]),
            transform: [{ scale: curve([0, 0.12, 0.3, 0.4], [0, 0, 1.12, 1]) }],
          }}
        >
          <Check color={bg} strokeWidth={3.4} size={44} />
        </Animated.View>
      </Animated.View>
      <Animated.Text
        accessibilityRole="header"
        style={{
          fontWeight: '800',
          fontSize: 25,
          color: ink,
          opacity: curve([0, 0.19, 0.33], [0, 0, 1]),
          transform: [
            {
              translateY: curve([0, 0.14, 0.38, 0.72, 1], [12, 12, 0, 0, -12]),
            },
          ],
        }}
      >
        {t('readyHome')}
      </Animated.Text>
    </Animated.View>
  );
}
