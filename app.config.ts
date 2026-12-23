import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const bundleIdentifier = process.env.IOS_BUNDLE_IDENTIFIER?.trim() || 'com.example.emailios';
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(bundleIdentifier)) {
    throw new Error('IOS_BUNDLE_IDENTIFIER must be a reverse-DNS bundle identifier.');
  }

  const clientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  if (clientId && !/^[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(clientId)) {
    throw new Error('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must be an iOS OAuth client ID.');
  }

  const plugins: NonNullable<ExpoConfig['plugins']> = [
    'expo-router',
    'expo-sqlite',
  ];
  if (clientId) {
    plugins.push(['@react-native-google-signin/google-signin', {
      iosUrlScheme: clientId.split('.').reverse().join('.'),
    }]);
  }

  return {
    ...config,
    name: 'Email Templates',
    slug: 'email-ios',
    version: '1.0.0',
    icon: './assets/icon.png',
    scheme: 'emailtemplates',
    platforms: ['ios'],
    userInterfaceStyle: 'automatic',
    ios: { bundleIdentifier },
    extra: { ...config.extra, googleIosClientId: clientId },
    plugins,
  };
};
