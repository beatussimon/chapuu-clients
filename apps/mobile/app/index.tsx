import { useState } from 'react';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Brand, Button, Language, useApp } from '../src/AppState';
import Home from '../src/Home';

export default function Index() {
  const { ready, bg, ink, muted, t, locale, seen, finishIntro, motion } =
    useApp();
  const { height, width } = useWindowDimensions();
  const [entered, setEntered] = useState(false);
  const router = useRouter();
  if (!ready)
    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: bg,
        }}
      >
        <Brand />
      </View>
    );
  if (seen || entered) return <Home />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          width: '100%',
          maxWidth: 560,
          alignSelf: 'center',
          paddingHorizontal: 24,
          paddingBottom: 20,
          gap: 16,
        }}
        bounces={false}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 6,
          }}
        >
          <Brand />
          <Language />
        </View>
        <Animated.View
          entering={motion ? FadeInUp.duration(220) : undefined}
          style={{ flexGrow: 1, justifyContent: 'center', gap: 18 }}
        >
          <Image
            source={require('../assets/market.jpg')}
            style={{
              width: '100%',
              height: Math.min(Math.max(height * 0.42, 154), width * 1.04),
              borderRadius: 28,
            }}
            contentFit="cover"
          />
          <View style={{ gap: 10 }}>
            <Text
              accessibilityRole="header"
              style={{
                fontSize: width < 365 ? 30 : 36,
                fontWeight: '800',
                letterSpacing: -1.1,
                color: ink,
              }}
            >
              {locale === 'zh-Hans'
                ? t('headline').replace('，', '，\n')
                : t('headline')}
            </Text>
            <Text style={{ fontSize: 17, lineHeight: 25, color: muted }}>
              {t('subtitle')}
            </Text>
          </View>
        </Animated.View>
        <View style={{ gap: 10 }}>
          <Button
            label={t('explore')}
            onPress={() => {
              router.push('/area?intro=1');
              finishIntro();
              setEntered(true);
            }}
          />
          <Button
            label={t('signIn')}
            secondary
            onPress={() => {
              router.push('/sign-in');
              finishIntro();
              setEntered(true);
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
