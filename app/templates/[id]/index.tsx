import { useNavigation, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Alert, Text } from 'react-native';

import { Action, errorMessage, Loading, Note, Screen, styles } from '../../../src/components/ui';
import { useTemplate } from '../../../src/features/templates/useTemplate';
import { deleteTemplate } from '../../../src/services/storage';

export default function TemplateDetails() {
  const router = useRouter();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const { loading, error, value } = useTemplate();
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const deleteLock = useRef(false);

  async function remove(id: string) {
    if (deleteLock.current) return;
    deleteLock.current = true;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteTemplate(db, id);
      if (navigation.isFocused()) {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }
    } catch (caught) {
      setDeleteError(errorMessage(caught, 'Could not delete the template.'));
    } finally {
      deleteLock.current = false;
      setDeleting(false);
    }
  }

  if (loading) return <Loading />;
  if (!value) return <Screen><Note error>{error}</Note></Screen>;
  const params = { id: value.id };
  return <Screen>
    <Text accessibilityRole="header" style={styles.heading}>{value.name}</Text>
    {value.subject !== value.name && <Note>{value.subject}</Note>}
    <Action primary title="Use Template" disabled={deleting} onPress={() => router.push({ pathname: '/templates/[id]/use', params })} />
    <Action title="Edit Template" disabled={deleting} onPress={() => router.push({ pathname: '/templates/[id]/edit', params })} />
    <Note error>{deleteError}</Note>
    <Action destructive title={deleting ? 'Deleting Template...' : 'Delete Template'} disabled={deleting}
      onPress={() => Alert.alert('Delete template?', `"${value.name}" will be permanently deleted from this device.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void remove(value.id) },
      ])} />
  </Screen>;
}
