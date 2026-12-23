import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Group, Row, Screen, styles } from '../../../src/components/ui';
import { useGoogleSession } from '../../../src/features/auth/GoogleSession';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, waiting } = useGoogleSession();
  return <Screen>
    <Group>
      <Row title="Google Account" detail={user?.user.email ?? (waiting ? 'Connecting…' : 'Sign in to Gmail')}
        onPress={() => router.push('/account')} />
      <View style={styles.divider} />
      <Row title="Saved Recipients" onPress={() => router.push('/recipients')} />
    </Group>
  </Screen>;
}
