import { Provider } from '@/storage/preferences';
import { Stack } from 'expo-router/stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';
import { useDesign } from '@/theme';
export default function Layout() {
  const [loaded, error] = useFonts({
    Cinzel: require('@expo-google-fonts/cinzel/800ExtraBold/Cinzel_800ExtraBold.ttf'),
    Body: require('@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf'),
    Bold: require('@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf'),
  });
  if (!loaded && !error) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar hidden />
      {Platform.OS === 'android' && <NavigationBar hidden />}
      <Provider>
        <Routes />
      </Provider>
    </GestureHandlerRootView>
  );
}
function Routes() {
  const { t, move } = useDesign();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        orientation: 'landscape',
        animation: move ? 'default' : 'none',
        contentStyle: { backgroundColor: t.bg },
      }}
    />
  );
}
