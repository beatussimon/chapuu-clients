import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { Button, Language, useApp } from '../src/AppState';
import { MarketArt } from '../src/MarketArt';
import Home from '../src/Home';

export default function Index() {
  const { ready, bg, ink, muted, t, area, motion, locale, user } = useApp();
  const { height, width } = useWindowDimensions();
  const router = useRouter();
  if (!ready) return <View style={{ flex: 1, backgroundColor: bg }} />;
  if (area) return <Home />;
  const compact = width < 365 || height < 720;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        bounces={false}
        contentContainerStyle={{
          flexGrow: 1,
          width: '100%',
          maxWidth: 540,
          alignSelf: 'center',
          paddingBottom: 22,
        }}
      >
        <View
          style={{
            paddingTop: 6,
            alignItems: 'flex-end',
            paddingHorizontal: 24,
          }}
        >
          <Language />
        </View>
        <View
          style={{
            flexGrow: 1,
            justifyContent: 'center',
            gap: height < 650 ? 6 : compact ? 16 : 23,
            paddingVertical: height < 650 ? 4 : 14,
          }}
        >
          <Animated.View entering={motion ? FadeIn.duration(250) : undefined}>
            <MarketArt
              height={Math.min(
                width * 0.97,
                Math.max(
                  158,
                  height * (height < 650 ? 0.335 : compact ? 0.42 : 0.45),
                ),
              )}
            />
          </Animated.View>
          <View
            style={{ paddingHorizontal: 22, alignItems: 'center', gap: 14 }}
          >
            <Animated.View
              entering={motion ? FadeInUp.delay(100).duration(275) : undefined}
              style={{ gap: 12 }}
            >
              <Text
                accessibilityRole="header"
                style={{
                  fontSize: compact ? 29 : 34,
                  color: ink,
                  fontWeight: '800',
                  textAlign: 'center',
                  letterSpacing: locale === 'zh-Hans' ? 0 : -1,
                }}
              >
                {locale === 'zh-Hans'
                  ? t('headline').replace('，', '，\n')
                  : t('headline')}
              </Text>
              <Text
                style={{
                  fontSize: compact ? 15 : 16,
                  color: muted,
                  lineHeight: 23,
                  textAlign: 'center',
                }}
              >
                {t('subtitle')}
              </Text>
            </Animated.View>
          </View>
        </View>
        <View style={{ paddingHorizontal: 24, gap: 10, paddingTop: 12 }}>
          <Button label={t('explore')} onPress={() => router.push('/area')} />
          {!user && (
            <Button
              label={t('signIn')}
              secondary
              onPress={() => router.push('/sign-in')}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
