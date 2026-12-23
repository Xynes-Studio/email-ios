import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Action, Group, Loading, Note, Row, Screen, palette, styles } from '../../../src/components/ui';
import { useResource } from '../../../src/components/useResource';
import { useGoogleSession } from '../../../src/features/auth/GoogleSession';
import { gmailRead, readMessage } from '../../../src/services/gmail';

export default function InboxMessage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useGoogleSession();
  const message = useResource(useCallback(async (signal: AbortSignal) => (
    readMessage(await token(gmailRead), id, signal)
  ), [token, id]));

  if (!user) return <Screen><Note>Sign in to read this message.</Note></Screen>;
  if (message.loading) return <Loading />;
  if (!message.value) return <Screen>
    <Note error>{message.error}</Note>
    <Action title="Try Again" onPress={message.reload} />
  </Screen>;
  const { subject, body, from, date, snippet } = message.value;
  return <Screen>
    <Text accessibilityRole="header" style={styles.heading}>{subject}</Text>
    <Group><Row title={from} detail={date ? new Date(date).toLocaleString() : undefined} /></Group>
    <View style={messageStyles.body}>
      <Text selectable style={styles.text}>{body || snippet || 'No readable message body available.'}</Text>
    </View>
  </Screen>;
}

const messageStyles = StyleSheet.create({
  body: { backgroundColor: palette.surface, borderRadius: 16, padding: 16 },
});
