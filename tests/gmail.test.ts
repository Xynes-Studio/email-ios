import { Base64 } from 'js-base64';

import { parseAddresses, validateRecipients } from '../src/domain/recipients';
import { encodeEmail, listInbox, readMessage, sendEmail, type PreparedEmail } from '../src/services/gmail';

const email: PreparedEmail = {
  recipients: { To: ['one@example.com'], Cc: ['two@example.com'], Bcc: ['three@example.com'] },
  subject: 'Morning 🚀',
  html: '<p>Hello 🌍</p>',
  plain: 'Hello 🌍',
};

afterEach(() => jest.restoreAllMocks());

test('validates addresses, removes equivalent entries, and rejects cross-field duplicates', () => {
  expect(parseAddresses('one@example.com; ONE@EXAMPLE.COM, two@example.com'))
    .toEqual(['ONE@EXAMPLE.COM', 'two@example.com']);
  expect(() => parseAddresses('one@example.com\r\nBcc: bad@example.com')).toThrow();
  expect(() => validateRecipients({ To: ['one@example.com'], Cc: [], Bcc: ['ONE@example.com'] }))
    .toThrow('more than one');
});

test('encodes multipart mail with UTF-8 text, HTML and recipient headers', () => {
  const raw = encodeEmail(email, 'owner@example.com');
  expect(raw).toMatch(/^[A-Za-z0-9_-]+$/);
  const message = Base64.decode(raw);
  expect(message).toMatch(/multipart\/alternative/);
  expect(message).toContain('To: <one@example.com>');
  expect(message).toContain('Cc: <two@example.com>');
  expect(message).toContain('Bcc: <three@example.com>');
  expect(message).toContain(Base64.encode(email.subject));
  expect(message).toContain(Base64.encode(email.plain));
  expect(message).toContain(Base64.encode(email.html));
  expect(() => encodeEmail({ ...email, subject: 'Hello\r\nBcc: wrong@example.com' }, 'owner@example.com')).toThrow();
});

function respond(value: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => value } as Response;
}

test('loads latest inbox metadata and opens an HTML-only message', async () => {
  const mock = jest.spyOn(global, 'fetch').mockResolvedValueOnce(respond({ messages: [{ id: 'one' }] }))
    .mockResolvedValueOnce(respond({
      id: 'one',
      payload: { headers: [{ name: 'Subject', value: 'Hi' }, { name: 'From', value: 'friend@example.com' }] },
    }))
    .mockResolvedValueOnce(respond({
      id: 'one',
      payload: { parts: [{ mimeType: 'text/html', body: { data: Base64.encodeURI('<p>Hello!</p>') } }] },
    }));

  await expect(listInbox('test-token')).resolves.toEqual([expect.objectContaining({ id: 'one', subject: 'Hi' })]);
  await expect(readMessage('test-token', 'one')).resolves.toMatchObject({ body: 'Hello!' });
  expect(mock.mock.calls[0][0]).toContain('labelIds=INBOX&maxResults=20');
  expect(mock.mock.calls[0][1]?.headers).toEqual({ Authorization: 'Bearer test-token' });
});

test('sends a single POST and resolves only after Gmail confirms an ID', async () => {
  const mock = jest.spyOn(global, 'fetch').mockResolvedValueOnce(respond({ id: 'sent-message' }));
  await expect(sendEmail('test-token', 'owner@example.com', email)).resolves.toBe('sent-message');
  expect(mock).toHaveBeenCalledTimes(1);
  expect(mock.mock.calls[0][0]).toMatch(/\/messages\/send$/);
  expect(mock.mock.calls[0][1]?.method).toBe('POST');
});

test('classifies uncertain send delivery without retrying', async () => {
  const mock = jest.spyOn(global, 'fetch').mockRejectedValueOnce(new Error('Connection dropped'));
  await expect(sendEmail('test-token', 'owner@example.com', email)).rejects.toMatchObject({ deliveryUncertain: true });
  expect(mock).toHaveBeenCalledTimes(1);
});

test('labels denied Gmail permission so the user can reconnect', async () => {
  jest.spyOn(global, 'fetch').mockResolvedValueOnce(respond({}, 403));
  await expect(listInbox('test-token')).rejects.toMatchObject({ status: 403, deliveryUncertain: false });
});
