import { Stack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Fragment, useCallback } from 'react';
import { Button, View } from 'react-native';

import { Action, EmptyState, Group, Loading, Note, Row, Screen, styles } from '../../../src/components/ui';
import { useResource } from '../../../src/components/useResource';
import { listTemplates } from '../../../src/services/storage';

export default function TemplatesScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const templates = useResource(useCallback(() => listTemplates(db), [db]));

  return <Screen>
    <Stack.Screen options={{ headerRight: () => <Button title="New" onPress={() => router.push('/templates/new')} /> }} />
    {templates.loading && <Loading />}
    {templates.error && <>
      <Note error>{templates.error}</Note>
      <Action title="Try Again" onPress={templates.reload} />
    </>}
    {templates.value?.length === 0 && <EmptyState
      title="Create your first template"
      detail="Add a subject and an HTML body you can personalize before sending."
      action={<Action primary title="Create Template" onPress={() => router.push('/templates/new')} />}
    />}
    {!!templates.value?.length && <Group>
      {templates.value.map((template, index) => <Fragment key={template.id}>
        {index > 0 && <View style={styles.divider} />}
        <Row
          title={template.name}
          detail={template.subject === template.name ? undefined : template.subject}
          onPress={() => router.push({ pathname: '/templates/[id]', params: { id: template.id } })}
        />
      </Fragment>)}
    </Group>}
  </Screen>;
}
