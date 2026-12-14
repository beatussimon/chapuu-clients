import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '../src/AppState';
function Routes() {
  const { bg, dark, motion } = useApp();
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: bg },
          animation: motion ? 'default' : 'none',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="area" options={{ presentation: 'modal' }} />
        <Stack.Screen name="sign-in" />
      </Stack>
    </>
  );
}
export default function Root() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProvider>
          <Routes />
        </AppProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
