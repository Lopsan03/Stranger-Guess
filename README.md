# Stranger Guess

A shared TV game with phone controllers. **Start Game** opens Classic mode. **One question + reflection** runs a custom question, author guessing, vote graphs, and untimed spoken reflection.

## Run locally

Requires Node.js 22+ and npm. In PowerShell use `npm.cmd` if execution policy blocks `npm.ps1`.

```powershell
cd C:\Users\david\Stranger-Guess
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000. For phones on the same Wi-Fi, open the **Network** URL printed by Vite on the host before creating a room. A QR generated from localhost cannot work on another device. Allow the server through Windows Firewall if needed. Remote players need the deployed HTTPS URL.

Firebase configuration is in `firebase-applet-config.json`. Anonymous Authentication and Firestore must be enabled. No Gemini key is needed. Keep the host browser open and awake.

## Tests and instructions

See [TESTING.md](TESTING.md) for the step-by-step host/phone acceptance test and verification record. See [PLAN.md](PLAN.md) for the implementation plan.

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

`lint` runs TypeScript checking. Live browser tests require Google Chrome and network access to Firebase. They create real isolated test rooms and delete their records afterward. Opt in explicitly:

```powershell
$env:LIVE_GAME_TEST='1'
npm.cmd run test:browser
```

Screenshots are in ignored `test-results/`. One test waits the actual 60 seconds; other phases shorten stored deadlines for speed.

## GitHub and Vercel

The intended production branch is `main`. Verify this in the existing Vercel project's Git settings. Framework: Vite. Build: `npm run build`. Output: `dist`. `vercel.json` handles direct join/screen/play URLs.

After deployment, repeat the manual acceptance test on HTTPS, including opening a QR link on a phone. A local build does not verify Vercel's connection, production-branch setting, or Firebase authorization of the deployed domain.

## Limits

- Automatic transitions require the host browser to remain open. Reopening resumes from the stored phase. Devices should use automatic clock settings.
- The existing Firestore rules allow any anonymously authenticated client to read/write game data. UI guards prevent normal duplicate/deadline mistakes, not hostile custom clients. Private answers and tamper-resistant public play require backend-enforced rules and server-side transitions.
- The original Classic engine remains. The new transactional phase engine applies to reflection rooms; this is not a complete audit of every Classic path.
