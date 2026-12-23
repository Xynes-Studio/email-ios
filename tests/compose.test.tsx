import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useSQLiteContext } from 'expo-sqlite';

import { useGoogleSession } from '../src/features/auth/GoogleSession';
import { ComposeScreen } from '../src/features/compose/ComposeScreen';
import { gmailSend, sendEmail, type PreparedEmail } from '../src/services/gmail';
import { rememberRecipients } from '../src/services/storage';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn() }));
jest.mock('react-native-webview', () => ({ WebView: jest.requireActual('react-native').View }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: jest.requireActual('react-native').View }));
jest.mock('../src/components/useResource', () => ({
  useResource: () => ({ value: [], reload: jest.fn() }),
}));
jest.mock('../src/features/auth/GoogleSession', () => ({ useGoogleSession: jest.fn() }));
jest.mock('../src/services/storage', () => ({
  listRecipients: jest.fn(),
  rememberRecipients: jest.fn(),
}));
jest.mock('../src/services/gmail', () => ({
  gmailSend: 'test-gmail-send',
  sendEmail: jest.fn(),
  GmailError: Error,
}));

const template = {
  id: 'template-id', updatedAt: 0, name: 'Daily Update', subject: 'Update', head: '',
  body: '<p>Hi ${name}. ${date("YYYY-MM-DD")}</p>',
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useSQLiteContext).mockReturnValue({} as never);
});

test('previews and remembers recipients without a Google client ID', async () => {
  jest.mocked(useGoogleSession).mockReturnValue({ configured: false, user: null } as never);
  await render(<ComposeScreen template={template} />);
  await fireEvent.changeText(screen.getByLabelText('To'), 'friend@example.com');
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Taylor');
  await fireEvent.press(screen.getByText('Preview Email'));
  expect(screen.getAllByText('friend@example.com')).toHaveLength(2);
  expect(screen.getByLabelText('HTML email preview')).toBeTruthy();
  expect(screen.queryByText('Send Email')).toBeNull();
  expect(rememberRecipients).toHaveBeenCalledWith({}, ['friend@example.com']);
  expect(sendEmail).not.toHaveBeenCalled();
});

test('fits a fixed-width email to Preview and hides remote images until the user loads them', async () => {
  jest.mocked(useGoogleSession).mockReturnValue({ configured: false, user: null } as never);
  const image = '<img src="https://cdn.example.com/header.jpg" width="600" height="123" alt="Header">';
  await render(<ComposeScreen template={{
    ...template,
    body: `<table style="width:600px"><tr><td style="width:600px">${image}</td></tr></table><p>Hello</p>`,
  }} />);
  await fireEvent.changeText(screen.getByLabelText('To'), 'friend@example.com');
  await fireEvent.press(screen.getByText('Preview Email'));
  const preview = () => screen.getByLabelText('HTML email preview');
  const previewHtml = () => preview().props.source.html;
  expect(preview()).toHaveProp('incognito', true);
  expect(preview()).toHaveProp('allowsLinkPreview', false);
  expect(previewHtml()).toContain(image);
  expect(previewHtml()).toContain('table{max-width:100%!important}');
  expect(previewHtml()).toContain("default-src 'none'");
  expect(previewHtml()).not.toContain('img-src https:');
  expect(previewHtml()).toContain('img{display:none!important}');
  await fireEvent.press(screen.getByRole('button', { name: 'Load Remote Images' }));
  expect(previewHtml()).toContain("default-src 'none'; img-src https:");
  expect(previewHtml()).not.toContain('img{display:none!important}');
});

test('uses the same prepared draft and ignores duplicate Send taps', async () => {
  let resolveSend: (id: string) => void = () => {};
  jest.mocked(sendEmail).mockImplementationOnce(() => new Promise(resolve => { resolveSend = resolve; }));
  const token = jest.fn().mockResolvedValue('test-token');
  jest.mocked(useGoogleSession).mockReturnValue({
    user: { user: { email: 'owner@example.com' }, scopes: [gmailSend] },
    token,
  } as never);
  await render(<ComposeScreen template={{
    ...template,
    body: `<img src="https://ci3.googleusercontent.com/meips/cached#https://cdn.example.com/header.jpg">${template.body}`,
  }} />);
  await fireEvent.press(screen.getByText('Self'));
  await fireEvent.changeText(screen.getByLabelText('Name'), 'R&D');
  await fireEvent.press(screen.getByText('Preview Email'));
  expect(sendEmail).not.toHaveBeenCalled();
  const button = screen.getByText('Send Email');
  await fireEvent.press(button);
  await fireEvent.press(button);
  expect(sendEmail).toHaveBeenCalledTimes(1);
  const [, from, draft] = jest.mocked(sendEmail).mock.calls[0] as [string, string, PreparedEmail];
  expect(from).toBe('owner@example.com');
  expect(draft.recipients.To).toEqual(['owner@example.com']);
  expect(draft.html).toContain('<img src="https://cdn.example.com/header.jpg">');
  expect(draft.html).not.toContain('max-width:100%!important');
  expect(draft.html).toContain('Hi R&amp;D.');
  await act(async () => resolveSend('gmail-message-id'));
  expect(screen.getByText('Email Sent')).toBeTruthy();
});
