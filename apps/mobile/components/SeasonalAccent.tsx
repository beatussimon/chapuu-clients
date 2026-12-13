import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, AppState } from 'react-native';
import { Egg, Flower2, Heart, Leaf, MoonStar, PartyPopper, Snowflake, Sparkles, Sun, TreePine } from 'lucide-react-native';
import apiClient from '../services/api';

const motifs: Record<string, [typeof Heart, string]> = {
  christmas: [TreePine, '#25bc85'],
  new_year: [PartyPopper, '#ffb52d'],
  valentine: [Heart, '#f44271'],
  ramadan: [MoonStar, '#e9ad29'],
  eid: [Sparkles, '#1ebd98'],
  easter: [Egg, '#b394f9'],
  spring: [Flower2, '#ff86ac'],
  summer: [Sun, '#ffb629'],
  autumn: [Leaf, '#eb732e'],
  winter: [Snowflake, '#55bdec'],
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

export default function SeasonalAccent({ animated = false }: { animated?: boolean }) {
  const current = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [reduce, setReduce] = useState(true);
  const scale = useRef(new Animated.Value(1)).current;
  const motif = motifs[current];
  useEffect(() => {
    if (!animated) return;
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const change = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => change.remove();
  }, [animated]);
  useEffect(() => {
    if (!animated || !motif || reduce) return;
    const pulse = Animated.loop(Animated.sequence([
      Animated.timing(scale, { toValue: 1.12, duration: 850, useNativeDriver: true, isInteraction: false }),
      Animated.timing(scale, { toValue: 1, duration: 850, useNativeDriver: true, isInteraction: false }),
      Animated.delay(2400),
    ]));
    pulse.start();
    return () => { pulse.stop(); scale.setValue(1); };
  }, [animated, motif, reduce, scale]);
  if (!motif) return null;
  const [Icon, color] = motif;
  return <Animated.View pointerEvents="none" accessible={false}
    style={{ marginLeft: animated ? 7 : 0, transform: [{ scale }] }}>
    <Icon size={animated ? 19 : 17} color={color} />
  </Animated.View>;
}
