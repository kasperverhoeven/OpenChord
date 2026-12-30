# OpenChord
Clean Ultimate Guitar chords with auto scroll and a private song library (Firestore).

## Setup
1. Create a GitHub repo `OpenChord`, upload these files, and enable Settings > Pages (branch `main`).
2. In the Firebase console: create a project, add a web app and copy its values into `firebase-config.js`.
3. Enable Authentication > Google, and add `kasperverhoeven.github.io` under Authorized domains.
4. Create a Firestore database and publish `firestore.rules` under Rules.
5. In Chrome or Edge: `chrome://extensions` > Developer mode > Load unpacked > choose `extension/`.

Different repo name or username? Change the address in `extension/manifest.json`, `extension/background.js` and `manifest.json`.

## Use
Paste a song link in the app, or press the extension button on a song page.
Space or a Bluetooth page pedal starts and pauses scrolling.
Adding songs needs the desktop extension; your library works on any phone or tablet.

For personal use. Ultimate Guitar's terms restrict copying its content, so keep your library private.
