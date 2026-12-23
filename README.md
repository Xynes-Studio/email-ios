# Email Templates for iOS

A React Native app for reusable HTML email. Templates and saved recipients live in SQLite on the iPhone. Gmail requests go directly from the app to Google.

## Run on iOS

Install Node 22.13 or later, Xcode and CocoaPods. Run `npm ci` followed by `npm run ios` for a simulator build. You can create templates, enter recipients and preview email before Google is configured.

For a signed build, copy `.env.example` to `.env.local` and replace the simulator placeholder `com.example.emailios` with a bundle identifier you control in `IOS_BUNDLE_IDENTIFIER`.

To enable Google, use your own Google Cloud project and enable the Gmail API. Choose Personal mode for single-account use. Register your bundle identifier with an **iOS** OAuth client and set `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` in `.env.local`. The app derives the callback URL scheme during native project generation.

For a personal iPhone, run `npx expo prebuild --platform ios`, then `npx pod-install ios` and open the workspace in `ios/`. In Xcode choose the Email Templates target, enable automatic signing and select your Apple Developer team under Signing & Capabilities. Select your iPhone with Developer Mode enabled and run. Start Metro with `npm start` for Debug. Choose the Release build configuration for a standalone device run. Re-run prebuild after changing the Google ID or bundle identifier. Xcode's free Personal Team profile needs renewal after seven days.

The iOS OAuth client ID is public configuration and is included in the app bundle. Keep `.env.local` out of Git, and never put OAuth secrets, access tokens, or signing credentials in `EXPO_PUBLIC_*` variables or Expo config.

Signing out disconnects Google from this device without revoking the grant. To revoke access, remove the app from your [Google Account connections](https://myaccount.google.com/connections).

## Body variables and email HTML

Use `${name}` to prompt for a value in Compose. Use `${date("YYYY-MM-DD")}` or `${date("dddd, MMMM D")}` for the device-local date. The renderer supports common Day.js date/time formatting tokens and bracketed literals. The preview freezes the values and date for sending. Put the optional email CSS in a `<style>` tag in Head. The renderer accepts text, headings, lists, tables, HTTPS links and a subset of CSS for email. Inbox message bodies open as readable text.

Preview fits wide tables and images to the screen without changing the sent layout. Emails can include `<img>` tags with public HTTPS URLs. If an image copied from Gmail contains its original HTTPS URL, the app uses that URL instead of Gmail's proxy. Tap **Load Remote Images** to display images in Preview; they are included in the sent email either way. The recipient's mail client may still block remote images.

To delete a saved template, open it from Templates, tap **Delete Template**, and confirm. This removes the local template, not any emails you've already sent.

## Checks

Run `npm run typecheck`, `npm run lint` and `npm test`. With a simulator build installed, run `maestro test -e APP_ID=com.example.emailios e2e/templates.yaml` (use your `IOS_BUNDLE_IDENTIFIER` if configured) to exercise template creation, editing, preview and local persistence. The smoke flow uses a reserved example address and stops at Preview.

Run `npm audit` before release. Jest is pinned to 30.4.2 (supported by `jest-expo`) with patched transitive dependencies while the newer Expo-recommended Jest release pulls in affected tooling.

For the signed-iPhone release check, sign in and authorize read/send, open a recent Inbox message, send a template to Self and an approved test address, check Gmail Sent and recipient rendering, and repeat after relaunch with Metro stopped. Check VoiceOver and larger text in both appearances.

[Google Personal mode](https://support.google.com/cloud/answer/15544987) · [iOS OAuth client](https://developers.google.com/identity/sign-in/ios/api-access) · [Apple Personal Team](https://developer.apple.com/help/account/basics/about-your-developer-account/)

## License

[MIT](LICENSE)
