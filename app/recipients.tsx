import { useSQLiteContext } from 'expo-sqlite';
import { Fragment, useCallback, useState } from 'react';
import { Alert, View } from 'react-native';

import { Action, errorMessage, EmptyState, Group, Loading, Note, Row, Screen, styles } from '../src/components/ui';
import { useResource } from '../src/components/useResource';
import { forgetRecipient, listRecipients } from '../src/services/storage';

export default function SavedRecipients() {
  const db = useSQLiteContext();
  const recipients = useResource(useCallback(() => listRecipients(db), [db]));
  const [error, setError] = useState('');

  async function remove(address: string) {
    setError('');
    try {
      await forgetRecipient(db, address);
      recipients.reload();
    } catch (caught) {
      setError(errorMessage(caught, 'Could not remove this recipient.'));
    }
  }

  return <Screen>
    {recipients.loading && <Loading />}
    <Note error>{recipients.error || error}</Note>
    {recipients.error && <Action title="Try Again" onPress={recipients.reload} />}
    {recipients.value?.length === 0 && <EmptyState title="No saved recipients yet" detail="Add an address while composing to reuse it here." />}
    {!!recipients.value?.length && <Group>
      {recipients.value.map((address, index) => <Fragment key={address}>
        {index > 0 && <View style={styles.divider} />}
        <Row title={address} remove onPress={() => Alert.alert(
          'Remove saved recipient?', address,
          [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => void remove(address) }],
        )} />
      </Fragment>)}
    </Group>}
  </Screen>;
}
