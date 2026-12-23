import { useNavigation, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';

import { Action, errorMessage, Field, Group, Note, Screen, styles } from '../../components/ui';
import type { Template, TemplateFields } from '../../domain/templates';
import { saveTemplate } from '../../services/storage';

const empty: TemplateFields = { name: '', subject: '', head: '', body: '' };
const example: TemplateFields = {
  name: 'Daily update',
  subject: 'Daily update',
  head: '<style>h1 { color: #185472; }</style>',
  body: '<h1>Update for ${date("MMMM D, YYYY")}</h1>\n<p>Hi ${name},</p>\n<p>${update}</p>',
};

export function TemplateEditor({ template }: { template?: Template }) {
  const router = useRouter();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const [fields, setFields] = useState<TemplateFields>(template ?? empty);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showHead, setShowHead] = useState(false);
  const lock = useRef(false);

  async function save() {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setError('');
    Keyboard.dismiss();
    try {
      const id = await saveTemplate(db, fields, template?.id);
      if (navigation.canGoBack()) router.back();
      else router.replace({ pathname: '/templates/[id]', params: { id } });
    } catch (caught) {
      setError(errorMessage(caught, 'Could not save the template.'));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  function update(field: keyof TemplateFields, value: string) {
    setFields(previous => ({ ...previous, [field]: value }));
  }

  return <Screen footer={<>
    <Note error>{error}</Note>
    <Action primary disabled={saving} title={saving ? 'Saving…' : 'Save Template'} onPress={() => void save()} />
  </>}>
    {!template && Object.values(fields).every(value => !value) &&
      <Action compact title="Start With an Example" onPress={() => setFields(example)} />}
    <Group title="Details">
      <Field testID="template-name" label="Name" placeholder="Template name" value={fields.name}
        onChangeText={value => update('name', value)} maxLength={80} />
      <View style={styles.divider} />
      <Field testID="template-subject" label="Subject" placeholder="Email subject" value={fields.subject}
        onChangeText={value => update('subject', value)} maxLength={160} />
    </Group>
    <Group title="Email content">
      <Field label="Body" placeholder="<p>Write your email here</p>" value={fields.body} onChangeText={value => update('body', value)}
        multiline code autoCorrect={false} autoCapitalize="none" smartInsertDelete={false} maxLength={60000} />
      <View style={styles.divider} />
      <Action title={showHead ? 'Hide HTML Head' : fields.head.trim() ? 'Edit HTML Head' : 'Add HTML Head (Optional)'}
        expanded={showHead} onPress={() => setShowHead(previous => !previous)} />
      {showHead && <Field label="Head (optional)" placeholder="<style>…</style>" value={fields.head}
        onChangeText={value => update('head', value)} multiline code autoCorrect={false}
        autoCapitalize="none" smartInsertDelete={false} maxLength={16000} />}
    </Group>
    <Note>{'Use ${name} in the body for a field you’ll fill in later. Use ${date("YYYY-MM-DD")} to insert today’s date.'}</Note>
  </Screen>;
}
