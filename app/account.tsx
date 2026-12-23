import { Alert, useColorScheme, View } from 'react-native';
import { GoogleSigninButton } from '@react-native-google-signin/google-signin';

import { Action, Group, Loading, Note, Row, Screen, styles } from '../src/components/ui';
import { useGoogleSession } from '../src/features/auth/GoogleSession';
import { gmailRead, gmailSend } from '../src/services/gmail';

export default function GoogleAccount() {
  const { configured, user, waiting, error, connect, disconnect } = useGoogleSession();
  const dark = useColorScheme() === 'dark';
  const canRead = !!user?.scopes.includes(gmailRead);
  const canSend = !!user?.scopes.includes(gmailSend);
  return <Screen>
    {!configured && <Note>Google sign-in will be available after the iOS OAuth client ID is configured in this build.</Note>}
    {configured && !user && <GoogleSigninButton
      size={GoogleSigninButton.Size.Wide}
      color={dark ? GoogleSigninButton.Color.Dark : GoogleSigninButton.Color.Light}
      disabled={waiting}
      onPress={() => void connect()}
    />}
    {user && <>
      <Group title="Signed in as">
        <Row title={user.user.name || user.user.email} detail={user.user.name ? user.user.email : undefined} detailLines={0} />
      </Group>
      <Group title="Gmail permissions">
        <Row title="Read Gmail" detail={canRead ? 'Allowed' : 'Permission required'} />
        <View style={styles.divider} />
        <Row title="Send Gmail" detail={canSend ? 'Allowed' : 'Permission required'} />
      </Group>
      {(!canRead || !canSend) &&
        <Action title="Grant Gmail Access" disabled={waiting} onPress={() => void connect()} />}
      <Action title="Sign Out" disabled={waiting} onPress={() => Alert.alert(
        'Sign out of Google?', 'Your templates and saved recipients stay on this iPhone. To revoke Gmail access, remove this app from your Google Account connections.',
        [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign Out', style: 'destructive', onPress: () => void disconnect() }],
      )} />
    </>}
    {waiting && <Loading />}
    <Note error>{error}</Note>
  </Screen>;
}
