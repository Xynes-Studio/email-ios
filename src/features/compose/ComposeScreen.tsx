import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Keyboard, Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Action, errorMessage, Field, Group, Note, Row, Screen, styles } from '../../components/ui';
import { useResource } from '../../components/useResource';
import { renderEmail } from '../../domain/html';
import { emailKey, parseAddresses, recipientFields, validateRecipients, type RecipientField, type Recipients } from '../../domain/recipients';
import { templateVariables, type Template } from '../../domain/templates';
import { GmailError, gmailSend, sendEmail, type PreparedEmail } from '../../services/gmail';
import { listRecipients, rememberRecipients } from '../../services/storage';
import { useGoogleSession } from '../auth/GoogleSession';

const blank = { To: [], Cc: [], Bcc: [] } satisfies Recipients;
const inputs = { To: '', Cc: '', Bcc: '' };

function fieldLabel(name: string) {
  const words = name.replaceAll('_', ' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function HtmlPreview({ html }: { html: string }) {
  const { height, fontScale } = useWindowDimensions();
  const [loadImages, setLoadImages] = useState(false);
  const source = useMemo(() => {
    const csp = `default-src 'none'; ${loadImages ? 'img-src https:; ' : ''}style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'`;
    const previewStyles = `body{font:-apple-system-body;font-size:${Math.round(17 * fontScale)}px;color:#172633;margin:0;padding:8px;overflow-wrap:anywhere}table{max-width:100%!important}img{max-width:100%!important;height:auto!important}${loadImages ? '' : 'img{display:none!important}'}`;
    return {
      html: html
        .replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width, initial-scale=1">`)
        .replace('</head>', `<style>${previewStyles}</style></head>`),
    };
  }, [fontScale, html, loadImages]);
  return <>
    {!loadImages && html.includes('<img ') && <>
      <Note>Images are hidden in Preview until you load them. Loading contacts the image hosts.</Note>
      <Action compact title="Load Remote Images" onPress={() => setLoadImages(true)} />
    </>}
    <View style={[composeStyles.paper, { height: Math.max(228, Math.round(height * 0.39)) }]}>
      <WebView
        accessibilityLabel="HTML email preview"
        source={source}
        originWhitelist={['*']}
        javaScriptEnabled={false}
        allowFileAccess={false}
        allowsLinkPreview={false}
        incognito
        sharedCookiesEnabled={false}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={request => request.url === 'about:blank'}
        style={composeStyles.paperBackground}
      />
    </View>
  </>;
}

export function ComposeScreen({ template }: { template: Template }) {
  const db = useSQLiteContext();
  const router = useRouter();
  const session = useGoogleSession();
  const saved = useResource(useCallback(() => listRecipients(db), [db]));
  const [addresses, setAddresses] = useState<Recipients>(blank);
  const [pending, setPending] = useState(inputs);
  const [values, setValues] = useState<ReadonlyMap<string, string>>(new Map());
  const [showCopies, setShowCopies] = useState(false);
  const [savedField, setSavedField] = useState<RecipientField>();
  const [draft, setDraft] = useState<PreparedEmail>();
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const sendLock = useRef(false);
  const recipientLock = useRef(false);
  const names = useMemo(() => templateVariables(template.body), [template.body]);
  const canSend = !!session.user?.scopes.includes(gmailSend);
  const self = session.user?.user.email;
  const copyCount = addresses.Cc.length + addresses.Bcc.length;

  async function addAddresses(field: RecipientField, input: string, remember: boolean) {
    if (recipientLock.current) return;
    recipientLock.current = true;
    setError('');
    try {
      const added = parseAddresses(input);
      if (added.length === 0) throw new Error('Enter an email address.');
      const used = recipientFields.filter(key => key !== field).flatMap(key => addresses[key]).map(emailKey);
      if (added.some(address => used.includes(emailKey(address)))) {
        throw new Error('A recipient already appears in another field.');
      }
      if (remember) await rememberRecipients(db, added);
      setAddresses(previous => ({
        ...previous,
        [field]: [...new Map([...previous[field], ...added].map(address => [emailKey(address), address])).values()],
      }));
      setPending(previous => previous[field] === input ? { ...previous, [field]: '' } : previous);
      if (remember) saved.reload();
      setSavedField(undefined);
    } catch (caught) {
      setError(errorMessage(caught, 'Could not add the recipient.'));
    } finally {
      recipientLock.current = false;
    }
  }

  async function preview() {
    if (recipientLock.current) return;
    recipientLock.current = true;
    setError('');
    setSendError('');
    try {
      const next: Recipients = { To: [], Cc: [], Bcc: [] };
      const newAddresses: string[] = [];
      for (const field of recipientFields) {
        const added = parseAddresses(pending[field]);
        newAddresses.push(...added);
        next[field] = [...new Map([...addresses[field], ...added].map(address => [emailKey(address), address])).values()];
      }
      validateRecipients(next);
      const email = renderEmail(template, values, new Date());
      if (newAddresses.length) {
        await rememberRecipients(db, newAddresses);
        saved.reload();
      }
      setAddresses(next);
      setPending(inputs);
      Keyboard.dismiss();
      setDraft({ ...email, recipients: next });
    } catch (caught) {
      if (pending.Cc || pending.Bcc) setShowCopies(true);
      setError(errorMessage(caught, 'Could not preview the email.'));
    } finally {
      recipientLock.current = false;
    }
  }

  async function send() {
    const user = session.user;
    if (!draft || !user || sendLock.current || sent || uncertain) return;
    sendLock.current = true;
    setSending(true);
    setSendError('');
    try {
      const token = await session.token(gmailSend);
      await sendEmail(token, user.user.email, draft);
      setSent(true);
    } catch (caught) {
      if (caught instanceof GmailError && caught.deliveryUncertain) setUncertain(true);
      setSendError(errorMessage(caught, 'Could not send the email.'));
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  const closePreview = () => {
    if (!sendLock.current) setDraft(undefined);
  };

  function recipientSection(field: RecipientField) {
    return <View key={field}>
      {addresses[field].map(address => <Row
        key={emailKey(address)}
        title={address}
        remove
        onPress={() => setAddresses(previous => ({
          ...previous, [field]: previous[field].filter(value => emailKey(value) !== emailKey(address)),
        }))}
      />)}
      <Field testID={`recipient-${field}`} label={field} value={pending[field]} placeholder="Email address"
        onChangeText={text => setPending(previous => ({ ...previous, [field]: text }))}
        keyboardType="email-address" autoCorrect={false} autoCapitalize="none" maxLength={1024}
        submitBehavior="submit" onSubmitEditing={() => void addAddresses(field, pending[field], true)} />
      {(pending[field].trim() || (field === 'To' && self) || !!saved.value?.length) && <View style={composeStyles.shortcuts}>
        {pending[field].trim() !== '' &&
          <Action compact title={`Add to ${field}`} onPress={() => void addAddresses(field, pending[field], true)} />}
        {field === 'To' && self && <Action compact title="Self" onPress={() => void addAddresses('To', self, true)} />}
        {!!saved.value?.length &&
          <Action compact title={savedField === field ? 'Hide Saved' : 'Saved'}
            accessibilityLabel={savedField === field ? `Hide saved recipients for ${field}` : `Saved recipients for ${field}`}
            expanded={savedField === field}
            onPress={() => setSavedField(previous => previous === field ? undefined : field)} />}
      </View>}
      {savedField === field && saved.value?.map(address => <Row key={address} title={address}
        onPress={() => void addAddresses(field, address, false)} />)}
    </View>;
  }

  return <Screen footer={<>
    <Note error>{error || saved.error || (uncertain ? 'Check Gmail Sent before composing this message again.' : '')}</Note>
    {sent ? <Note>Email sent.</Note> : <Action primary title="Preview Email" onPress={() => void preview()} />}
  </>}>
    <Text accessibilityRole="header" style={styles.heading}>{template.name}</Text>
    {template.subject !== template.name && <Note>{template.subject}</Note>}
    <Group title="Recipients">
      {recipientSection('To')}
      <View style={styles.divider} />
      <View style={composeStyles.shortcuts}>
        <Action compact expanded={showCopies}
          title={showCopies ? 'Hide Cc / Bcc' : copyCount ? `Cc / Bcc · ${copyCount}` : 'Cc / Bcc'}
          onPress={() => {
            if (showCopies && savedField !== 'To') setSavedField(undefined);
            setShowCopies(previous => !previous);
          }} />
      </View>
      {showCopies && <>
        <View style={styles.divider} />
        {recipientSection('Cc')}
        <View style={styles.divider} />
        {recipientSection('Bcc')}
      </>}
    </Group>
    {!!names.length && <Group title="Template Fields">
      {names.map((name, index) => <View key={name}>
        {index > 0 && <View style={styles.divider} />}
        <Field testID={`variable-${name}`} label={fieldLabel(name)} placeholder="Enter a value"
          value={values.get(name) ?? ''} onChangeText={text => setValues(previous => new Map(previous).set(name, text))}
          maxLength={2000} />
      </View>)}
    </Group>}
    {!canSend && <Group><Row title="Connect Google to Send" onPress={() => router.push('/account')} /></Group>}
    <Modal visible={!!draft} presentationStyle="pageSheet" animationType="slide" onRequestClose={closePreview}>
      {!!draft && <SafeAreaView edges={['top']} style={styles.screen}>
        <Screen footer={<>
          <Note error>{sendError}</Note>
          {canSend && !sent && !uncertain &&
            <Action primary title={sending ? 'Sending…' : 'Send Email'} onPress={() => void send()} disabled={sending} />}
          <Action title={sent || uncertain ? 'Done' : 'Back to Compose'} onPress={closePreview} disabled={sending} />
        </>}>
          <Text accessibilityRole="header" style={styles.heading}>{sent ? 'Email Sent' : 'Preview'}</Text>
          <Group>
            {session.user && <Row title="From" detail={session.user.user.email} />}
            {recipientFields.map(field => draft.recipients[field].length > 0 &&
              <Row key={field} title={field} detailLines={0} detail={draft.recipients[field].join(', ')} />)}
            <Row title="Subject" detail={draft.subject} />
          </Group>
          <HtmlPreview html={draft.html} />
          {!canSend && <Note>Connect Google from Compose to send this email.</Note>}
        </Screen>
      </SafeAreaView>}
    </Modal>
  </Screen>;
}

const composeStyles = StyleSheet.create({
  shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 14, paddingBottom: 12, paddingTop: 8 },
  paper: { backgroundColor: '#FFFFFF', borderRadius: 16, overflow: 'hidden' },
  paperBackground: { backgroundColor: '#FFFFFF' },
});
