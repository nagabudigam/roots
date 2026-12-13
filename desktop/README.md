# Roots: Mac app

The Mac app is a thin Electron wrapper around the same web app that is in `../www`. It has no server and cannot reach the
internet: `main.js` refuses every request that is not for a file inside the app.

## Install

Open `dist/Roots arm64.dmg` and drag **Roots** onto **Applications**.

The app is signed for this Mac only. On another Mac, macOS will say it cannot check the app: right-click the app, choose
**Open**, then **Open** again (or allow it under System Settings › Privacy & Security). To give it to other people
without that warning it must be signed with an Apple Developer ID and notarised by Apple.

## Where the data is

`~/Library/Application Support/Family Net Worth/`. The app was called Family Net Worth before it became Roots, and
`main.js` keeps using that folder so no data is lost. The Mac app and the web app in a browser keep separate data. To move
data between them, or to a phone, use **Backup › Download backup** on one and **Open a backup file** on the other.

## Build again after changing the web app

```bash
cd desktop
npm install          # first time only
npx install-electron # first time only: downloads the Electron runtime
npm run build        # copies ../www, makes the icon, builds dist/…/Roots.app and the .dmg
```

- `npm start` runs the app from source without packaging.
- `npm run smoke` opens it with throwaway data, checks sign-in, storage and that the internet is blocked, then quits.
- `node build.mjs --arch=x64` builds for an Intel Mac; `--arch=universal` for both.
- The app is built for Apple-chip Macs (arm64) by default.

## Files

- `main.js`: the window, the menu, the `app://` file handler, the no-internet rule.
- `build.mjs`: copy, icon, package, sign, disk image.
- `build/icon.html`, `build/icon-1024.png`: the icon source.
- `smoke.js`: the self-check.
