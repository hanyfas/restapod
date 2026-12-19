# Restapod

A page for anyone who scans your QR code. Owners sign in, arrange widgets, and style the page. Visitors open `/p/<slug>` to call, message, send media, open WhatsApp, or send a cloud switch command.

## Local development

```bash
npm install
npm run emulators
npm run dev
```

The checked-in `.env.example` is empty. `.env.local` in this workspace points at the Firebase emulators with project id `demo-restapod`.

## Your Firebase project

1. In the Firebase console, add a Web app and enable Email/Password, Google, and Anonymous auth.
2. Create Cloud Firestore and Storage.
3. Copy `.env.example` to `.env.local` and fill in the web config. Set `VITE_USE_EMULATORS=false`.
4. Put your project id in `.firebaserc`, then deploy rules and hosting:

```bash
npm run build
npx firebase deploy --only firestore,storage,hosting
```

Live audio and video use browser WebRTC. Firestore carries ringing, the offer and answer, ICE candidates, and hang-up. The `iceServers` Cloud Function in `functions/` gives Cloudflare TURN credentials only to the caller and owner of a call. It reads `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` from Secret Manager (`firebase functions:secrets:set NAME`), and needs the Blaze plan. Create the TURN key in Cloudflare Realtime, then store the key id and secret. The page editor chooses Standard (540p) or High (720p) video. Calls prefer H.264 and keep the current call screen, including mute and answering a video call with the camera off. Calls connect while the owner keeps the dashboard open. The LiveKit version stays on the `jitsi` and `main` branches.

The Switch widget writes `pages/{pageId}/commands/{id}` with `status: pending`. A later door or device listener can act on that document.
