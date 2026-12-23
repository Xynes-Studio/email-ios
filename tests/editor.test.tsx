import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { Alert } from 'react-native';

import TemplateDetails from '../app/templates/[id]';
import { TemplateEditor } from '../src/features/templates/TemplateEditor';

const mockBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, canGoBack: () => true, replace: jest.fn() }),
  useFocusEffect: (callback: React.EffectCallback) =>
    jest.requireActual<typeof import('react')>('react').useEffect(callback, [callback]),
  useLocalSearchParams: () => ({ id: 'local-id' }),
  useNavigation: () => ({ canGoBack: () => true, isFocused: () => true }),
}));
jest.mock('expo-sqlite', () => ({ useSQLiteContext: jest.fn() }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'local-id' }));

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

test('loads an example and saves the edited fields through the local repository', async () => {
  const write = jest.fn().mockResolvedValue({ changes: 1 });
  jest.mocked(useSQLiteContext).mockReturnValue({ runAsync: write } as never);
  await render(<TemplateEditor />);
  await fireEvent.press(screen.getByText('Start With an Example'));
  await fireEvent.changeText(screen.getByLabelText('Name'), 'Weekly update');
  await fireEvent.press(screen.getByText('Save Template'));
  expect(mockBack).toHaveBeenCalledTimes(1);
  expect(write).toHaveBeenCalledWith(
    expect.stringContaining('INSERT INTO templates'),
    'local-id', 'Weekly update', 'Daily update', expect.stringContaining('<style>'),
    expect.stringContaining('${date("MMMM D, YYYY")}'), expect.any(Number),
  );
});

test('reports invalid fields without writing them', async () => {
  const write = jest.fn();
  jest.mocked(useSQLiteContext).mockReturnValue({ runAsync: write } as never);
  await render(<TemplateEditor />);
  await fireEvent.press(screen.getByText('Save Template'));
  expect(await screen.findByText('Enter a template name of up to 80 characters.')).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
});

async function openDeleteConfirmation(write: jest.Mock) {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const read = jest.fn().mockResolvedValue({
    id: 'local-id', name: 'Weekly update', subject: 'Update', head: '', body: '<p>Hello</p>', updatedAt: 0,
  });
  jest.mocked(useSQLiteContext).mockReturnValue({ getFirstAsync: read, runAsync: write } as never);
  await render(<TemplateDetails />);
  await fireEvent.press(await screen.findByRole('button', { name: 'Delete Template' }));
  return alert.mock.calls[0][2];
}

test('deletes only the selected template after confirmation and returns to the list', async () => {
  const write = jest.fn().mockResolvedValue({ changes: 1 });
  const buttons = await openDeleteConfirmation(write);
  expect(buttons).toEqual(expect.arrayContaining([expect.objectContaining({ text: 'Cancel', style: 'cancel' })]));
  expect(write).not.toHaveBeenCalled();
  await act(async () => buttons?.find(button => button.style === 'destructive')?.onPress?.());
  expect(write).toHaveBeenCalledWith('DELETE FROM templates WHERE id = ?', 'local-id');
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('keeps template details open and reports a delete failure', async () => {
  const write = jest.fn().mockRejectedValue(new Error('Database is unavailable.'));
  const buttons = await openDeleteConfirmation(write);
  await act(async () => buttons?.find(button => button.style === 'destructive')?.onPress?.());
  expect(screen.getByRole('alert')).toHaveTextContent('Database is unavailable.');
  expect(mockBack).not.toHaveBeenCalled();
});
