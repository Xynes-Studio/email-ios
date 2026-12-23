import { Stack } from 'expo-router';

import { stackAppearance } from '../../../src/components/ui';

export default function InboxLayout() {
  return <Stack screenOptions={stackAppearance}>
    <Stack.Screen name="index" options={{ title: 'Inbox', headerLargeTitle: true }} />
    <Stack.Screen name="[id]" options={{ title: 'Message' }} />
  </Stack>;
}
