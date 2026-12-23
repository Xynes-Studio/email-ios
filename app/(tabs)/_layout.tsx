import { NativeTabs } from 'expo-router/unstable-native-tabs';

import { palette } from '../../src/components/ui';

export default function TabsLayout() {
  return <NativeTabs tintColor={palette.accent} minimizeBehavior="never">
    <NativeTabs.Trigger name="(templates)">
      <NativeTabs.Trigger.Icon sf={{ default: 'doc.on.doc', selected: 'doc.on.doc.fill' }} />
      <NativeTabs.Trigger.Label>Templates</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="inbox">
      <NativeTabs.Trigger.Icon sf={{ default: 'tray', selected: 'tray.fill' }} />
      <NativeTabs.Trigger.Label>Inbox</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="settings">
      <NativeTabs.Trigger.Icon sf="gearshape" />
      <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
  </NativeTabs>;
}
