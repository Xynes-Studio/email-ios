import { Stack } from 'expo-router';

import { stackAppearance } from '../../../src/components/ui';

export default function TemplatesLayout() {
  return <Stack screenOptions={stackAppearance}>
    <Stack.Screen name="index" options={{ title: 'Templates', headerLargeTitle: true }} />
  </Stack>;
}
