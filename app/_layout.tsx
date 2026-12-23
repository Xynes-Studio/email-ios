import { Stack, useRouter } from 'expo-router';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { SQLiteProvider } from 'expo-sqlite';
import { Suspense } from 'react';
import { Button, useColorScheme } from 'react-native';

import { Loading, stackAppearance } from '../src/components/ui';
import { GoogleSessionProvider } from '../src/features/auth/GoogleSession';
import { initializeDatabase } from '../src/services/storage';

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const router = useRouter();
  const cancel = () => <Button title="Cancel" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />;
  return <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
    <Suspense fallback={<Loading />}>
      <SQLiteProvider databaseName="email-templates.db" onInit={initializeDatabase} useSuspense>
        <GoogleSessionProvider>
          <Stack screenOptions={stackAppearance}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="templates/new" options={{ title: 'New Template', presentation: 'modal', headerLeft: cancel }} />
            <Stack.Screen name="templates/[id]/index" options={{ title: 'Template' }} />
            <Stack.Screen name="templates/[id]/edit" options={{ title: 'Edit Template', presentation: 'modal', headerLeft: cancel }} />
            <Stack.Screen name="templates/[id]/use" options={{ title: 'Compose' }} />
            <Stack.Screen name="recipients" options={{ title: 'Saved Recipients' }} />
            <Stack.Screen name="account" options={{ title: 'Google Account' }} />
          </Stack>
        </GoogleSessionProvider>
      </SQLiteProvider>
    </Suspense>
  </ThemeProvider>;
}
