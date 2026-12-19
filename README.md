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

Live audio and video run through LiveKit Cloud. Firestore carries ringing, answer, and hang-up state. The `livekitToken` Cloud Function in `functions/` issues room tokens only to the caller and owner of a call. It reads `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` from Secret Manager (`firebase functions:secrets:set NAME`), and needs the Blaze plan. The page editor chooses Standard (540p) or High (720p) video. Video is published as H.264, and LiveKit switches that call to VP8 when the other browser cannot play H.264. Calls connect while the owner keeps the dashboard open.

The Switch widget writes `pages/{pageId}/commands/{id}` with `status: pending`. A later door or device listener can act on that document.
