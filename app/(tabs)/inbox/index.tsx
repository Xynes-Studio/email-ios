import { useRouter } from 'expo-router';
import { Fragment, useCallback } from 'react';
import { RefreshControl, View } from 'react-native';

import { Action, EmptyState, Group, Loading, Note, Row, Screen, palette, styles } from '../../../src/components/ui';
import { useResource } from '../../../src/components/useResource';
import { useGoogleSession } from '../../../src/features/auth/GoogleSession';
import { gmailRead, listInbox } from '../../../src/services/gmail';

function senderName(from: string) {
  return from.replace(/\s*<[^<>]+>\s*$/, '').replace(/^"(.*)"$/, '$1') || from;
}

function messageTime(timestamp?: number) {
  if (!timestamp) return undefined;
  const date = new Date(timestamp);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(date.getFullYear() !== today.getFullYear() && { year: 'numeric' }) });
}

export default function InboxScreen() {
  const router = useRouter();
  const { user, token, waiting } = useGoogleSession();

  if (waiting && !user) return <Loading />;
  if (!user?.scopes.includes(gmailRead)) return <Screen>
    <EmptyState title="Connect your Gmail inbox"
      detail="Grant Gmail read access to open recent messages here."
      action={<Action primary title="Google Account" onPress={() => router.push('/account')} />} />
  </Screen>;
  return <InboxMessages key={user.user.id} token={token} />;
}

function InboxMessages({ token }: { token: (scope: string) => Promise<string> }) {
  const router = useRouter();
  const messages = useResource(useCallback(async (signal: AbortSignal) => (
    listInbox(await token(gmailRead), signal)
  ), [token]), true);

  return <Screen refreshControl={<RefreshControl refreshing={messages.loading && !!messages.value}
    tintColor={palette.accent} onRefresh={messages.reload} />}>
    {messages.loading && !messages.value && <Loading />}
    {messages.error && <>
      <Note error>{messages.error}</Note>
      <Action title="Try Again" onPress={messages.reload} />
    </>}
    {!messages.loading && messages.value?.length === 0 && <EmptyState title="Your inbox is empty"
      detail="New Gmail messages will appear here." />}
    {!!messages.value?.length && <Group>
      {messages.value.map((item, index) => <Fragment key={item.id}>
        {index > 0 && <View style={styles.divider} />}
        <Row leading={senderName(item.from)} meta={messageTime(item.date)}
          title={item.subject} detail={item.snippet}
          onPress={() => router.push({ pathname: '/inbox/[id]', params: { id: item.id } })} />
      </Fragment>)}
    </Group>}
  </Screen>;
}
