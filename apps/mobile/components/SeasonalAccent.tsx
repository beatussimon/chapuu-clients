import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, AppState, View } from 'react-native';
import { Egg, Flower2, Heart, Leaf, MoonStar, PartyPopper, Snowflake, Sparkle, Sparkles, Sun, TreePine } from 'lucide-react-native';
import { seasonPalette, trimPositions, type Season } from '../../web/src/utils/season/palettes';
import apiClient from '../services/api';

const motifs: Record<Season, typeof Heart> = {
  christmas: TreePine,
  new_year: PartyPopper,
  valentine: Heart,
  ramadan: MoonStar,
  eid: Sparkles,
  easter: Egg,
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
  winter: Snowflake,
};

// The tab navigator keeps several screens mounted. Share one public request.
const listeners = new Set<() => void>();
let season = 'none';
let stop: (() => void) | undefined;
const snapshot = () => season;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    let controller: AbortController | undefined;
    async function refresh() {
      if (AppState.currentState === 'background') return;
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const { data } = await apiClient.get('/appearance/', { requiresAuth: false, signal: request.signal });
        if (request.signal.aborted || data?.active === season) return;
        season = data?.active ?? 'none';
        listeners.forEach(notify => notify());
      } catch {
        // Keep the last successful appearance while offline.
      }
    }
    refresh();
    const timer = setInterval(refresh, 300000);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    stop = () => {
      controller?.abort();
      clearInterval(timer);
      subscription.remove();
    };
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) stop?.();
  };
}

export function useSeasonTheme() {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  const colors = seasonPalette(current);
  if (!colors) return;
  const Icon = motifs[current as Season];
  return { colors, Icon, color: current === 'christmas' ? colors[2] : colors[0] };
}

export default function SeasonalAccent() {
  const theme = useSeasonTheme();
  return theme ? <theme.Icon size={20} color={theme.color} accessible={false} /> : null;
}

export function SeasonalWordmark({ children }: React.PropsWithChildren) {
  const theme = useSeasonTheme();
  const animated = !!theme;
  const [reduce, setReduce] = useState(true);
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!animated) return;
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const change = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => change.remove();
  }, [animated]);
  useEffect(() => {
    if (!animated || reduce) return;
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(scale, { toValue: 1.12, duration: 850, useNativeDriver: true, isInteraction: false }),
      Animated.timing(scale, { toValue: 1, duration: 850, useNativeDriver: true, isInteraction: false }),
      Animated.delay(1200),
    ]));
    pulse.start();
    return () => { pulse.stop(); scale.setValue(1); };
  }, [animated, reduce, scale]);
  if (!theme) return <>{children}</>;
  const { colors, Icon, color } = theme;
  return <>
    <View>
      {children}
      <Animated.View pointerEvents="none" accessible={false}
        style={{ position: 'absolute', left: 0, right: 0, top: '100%', opacity: scale.interpolate({
          inputRange: [1, 1.12], outputRange: [0.82, 1],
        }) }}>
        {trimPositions.map(([x, y], i) => (
          <View key={x} style={{ position: 'absolute', left: `${x}%`, top: y - 2, marginLeft: -2.5,
            width: 5, height: 6, borderRadius: 3, backgroundColor: colors[i % colors.length] }} />
        ))}
      </Animated.View>
    </View>
    <Animated.View pointerEvents="none" accessible={false}
      style={{ marginLeft: 8, marginRight: 6, transform: [{ scale }] }}>
      <Icon size={24} color={color} />
      <Sparkle size={12} fill={colors[1]} color={colors[1]} style={{ position: 'absolute', top: -4, right: -7 }} />
      <Sparkle size={9} fill={colors[0]} color={colors[0]} style={{ position: 'absolute', bottom: 0, right: -6 }} />
    </Animated.View>
  </>;
}
