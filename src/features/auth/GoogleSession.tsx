import {
  GoogleSignin, isSuccessResponse, type User,
} from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { gmailRead, gmailSend } from '../../services/gmail';

const configuredClientId: unknown = Constants.expoConfig?.extra?.googleIosClientId;
const clientId = typeof configuredClientId === 'string' ? configuredClientId : undefined;
const isConfigured = Boolean(clientId);
const scopes = [gmailRead, gmailSend];

if (clientId) GoogleSignin.configure({ iosClientId: clientId, scopes });

type GoogleSession = {
  configured: boolean;
  user: User | null;
  waiting: boolean;
  error: string;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  token: (scope: string) => Promise<string>;
};

const SessionContext = createContext<GoogleSession | null>(null);

export function GoogleSessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [waiting, setWaiting] = useState(isConfigured);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isConfigured) return;
    let active = true;
    async function restore() {
      try {
        const result = await GoogleSignin.signInSilently();
        if (active && result.type === 'success') setUser(result.data);
      } catch {
        if (active) setError('Your Google session could not be restored. Sign in again.');
      } finally {
        if (active) setWaiting(false);
      }
    }
    void restore();
    return () => { active = false; };
  }, []);

  async function connect() {
    if (!isConfigured || waiting) return;
    setWaiting(true);
    setError('');
    try {
      const result = user
        ? await GoogleSignin.addScopes({ scopes })
        : await GoogleSignin.signIn();
      if (result && isSuccessResponse(result)) setUser(result.data);
      const current = GoogleSignin.getCurrentUser();
      if (current) {
        setUser(current);
        if (scopes.some(scope => !current.scopes.includes(scope))) {
          setError('Allow Gmail read and send permissions to use both features.');
        }
      }
    } catch {
      setError('Google sign-in could not finish. Check your connection and try again.');
    } finally {
      setWaiting(false);
    }
  }

  async function disconnect() {
    setWaiting(true);
    setError('');
    try {
      await GoogleSignin.signOut();
      setUser(null);
    } catch {
      setError('Google sign-out failed. Try again.');
    } finally {
      setWaiting(false);
    }
  }

  const token = useCallback(async (scope: string) => {
    const current = GoogleSignin.getCurrentUser();
    if (!current || current.user.id !== user?.user.id || !current.scopes.includes(scope)) {
      throw new Error('Connect Google and grant the required Gmail permission.');
    }
    try {
      const { accessToken } = await GoogleSignin.getTokens();
      return accessToken;
    } catch {
      throw new Error('Your Google session needs attention. Sign out and sign in again.');
    }
  }, [user?.user.id]);

  return <SessionContext.Provider value={{ configured: isConfigured, user, waiting, error, connect, disconnect, token }}>
    {children}
  </SessionContext.Provider>;
}

export function useGoogleSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Google session provider is missing.');
  return session;
}
