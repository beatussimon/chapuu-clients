import React, { useCallback, useRef } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSeasonTheme } from '../SeasonalAccent';
import { Sparkle, Check, CookingPot, Package, ReceiptText, Search, Send, ShoppingBag, Ticket, Truck } from 'lucide-react-native';

const green = '#00cf98';
const positions = [0, .2, .38, .6, .8, 1];

function useMotion(duration: number, once: boolean) {
  const value = useRef(new Animated.Value(once ? 1 : 0)).current;
  useFocusEffect(useCallback(() => {
    let active = AppState.currentState === 'active';
    let stop = false;
    let reduced = true;
    let animation: Animated.CompositeAnimation | undefined;
    function update() {
      animation?.stop();
      if (!active || reduced) {
        value.setValue(once ? 1 : 0);
        return;
      }
      value.setValue(0);
      const run = Animated.timing(value, {
        toValue: 1, duration, easing: Easing.inOut(Easing.sin),
        useNativeDriver: true, isInteraction: false,
      });
      animation = once ? run : Animated.loop(run);
      animation.start();
    }
    const screen = AppState.addEventListener('change', state => {
      active = state === 'active';
      update();
    });
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', flag => {
      reduced = flag;
      update();
    });
    AccessibilityInfo.isReduceMotionEnabled().then(flag => {
      if (!stop) { reduced = flag; update(); }
    }).catch(() => {});
    return () => { stop = true; animation?.stop(); screen.remove(); motion.remove(); };
  }, [duration, once, value]));
  return value;
}

export function SendOrderArt() {
  const fold = useMotion(720, true);
  const flight = useMotion(3400, false);
  return <View accessible={false} style={{ height: 144, alignItems: 'center', justifyContent: 'center' }}>
    <Animated.View style={{
      position: 'absolute',
      opacity: fold.interpolate({ inputRange: [0, .65, 1], outputRange: [1, 1, 0] }),
      transform: [{ scaleX: fold.interpolate({inputRange:[0,1], outputRange:[1,.2]}) },
        { rotate: fold.interpolate({ inputRange:[0,1], outputRange:['6deg','-48deg'] }) }],
    }}><ReceiptText color="#fff" size={54} /></Animated.View>
    <Animated.View style={{
      opacity: fold.interpolate({ inputRange:[0,.55,1],outputRange:[0,0,1] }),
      transform: [
        { translateX: flight.interpolate({ inputRange:positions, outputRange:[0,88,48,-52,-88,0] }) },
        { translateY: flight.interpolate({ inputRange:positions, outputRange:[0,-22,24,24,-22,0] }) },
        { rotate: flight.interpolate({ inputRange:positions, outputRange:['15deg','112deg','198deg','247deg','356deg','375deg'] }) },
      ],
    }}><Send size={44} color="#fff" fill={green} strokeWidth={1.4}/></Animated.View>
  </View>;
}

function SeasonalOrderArt({ motion, confirmed }: { motion: Animated.Value; confirmed: boolean }) {
  const theme = useSeasonTheme();
  if (!theme) return null;
  const { Icon, colors, color } = theme;
  const rise = motion.interpolate({ inputRange: [0, .5, 1], outputRange: confirmed ? [8, -3, 0] : [0, -5, 0] });
  return <Animated.View accessible={false} pointerEvents="none" style={{
    position: 'absolute', width: 168, height: 76, transform: [{ translateY: rise }],
  }}>
    <Icon color={color} size={25} style={{ position: 'absolute', top: 3, left: 10 }} />
    <Sparkle color={colors[1]} fill={colors[1]} size={17} style={{ position: 'absolute', right: 18, top: 9 }} />
    <Sparkle color={colors[1]} fill={colors[1]} size={14} style={{ position: 'absolute', left: 24, top: 45 }} />
    {[[2, 35], [16, 64], [158, 36], [137, 58]].map(([left, top], i) => (
      <View key={left} style={{ position: 'absolute', left, top, width: 7, height: 8,
        borderRadius: 4, backgroundColor: colors[i % colors.length] }} />
    ))}
  </Animated.View>;
}

export function OrderStageArt({ state, pickup }: { state: string; pickup?: boolean }) {
  const confirmed = state === 'PAID' || state === 'COMPLETED';
  const t = useMotion(confirmed ? 440 : 2450, confirmed);
  const Icon = state === 'READY' ? ShoppingBag :
    state === 'OUT_FOR_DELIVERY' ? Truck :
    state === 'PREPARING' ? (pickup ? Package : CookingPot) :
    state === 'QUEUED' ? Ticket : ReceiptText;
  const bob = t.interpolate({inputRange:[0,.5,1],outputRange:[0,-5,0]});
  if (['CANCELLED','EXPIRED','REFUNDED'].includes(state)) return null;
  return <View style={{height:84, justifyContent:'center', alignItems:'center'}}>
    <SeasonalOrderArt motion={t} confirmed={confirmed} />
    {confirmed ? <Animated.View style={{
      borderRadius:31, width:62, height:62, backgroundColor:green, alignItems:'center', justifyContent:'center',
      transform:[{scale:t.interpolate({inputRange:[0,.72,1],outputRange:[.55,1.1,1]})}],
    }}><Check size={36} color="#0a0a0a" strokeWidth={3}/></Animated.View> :
    <Animated.View style={{ transform:[{translateY:bob},{rotate:t.interpolate({
      inputRange:[0,.5,1],outputRange:['-4deg','4deg','-4deg'],
    })}] }}>
      <Icon size={54} color="#f9fafb" strokeWidth={1.7}/>
      {state === 'AWAITING_PAYMENT' ?
        <Animated.View style={{position:'absolute',right:-6,bottom:2,transform:[{translateX:t.interpolate({inputRange:[0,.5,1],outputRange:[-20,0,-20]})}]}}>
          <Search size={30} color={green} strokeWidth={3}/>
        </Animated.View> :
        <View style={{position:'absolute',right:-12,top:2,width:7,height:7,borderRadius:4,backgroundColor:green}}/>}
    </Animated.View>}
  </View>;
}
