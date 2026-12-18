// Private screen: in a release build every window is blank in screenshots, screen recordings and screen sharing.
// Builds for this Mac (npm start, npm run install-app) leave it off so the owner can take screenshots while developing.
// build.mjs writes build-mode.json; only `node build.mjs --release` (npm run build:release) sets release: true.
let release = false;
try { release = require('./build-mode.json').release === true; } catch (e) { release = false; }
/* Automatic locking (idle, window hidden, screen lock, sleep) is on in release builds only. Builds for this Mac open
   once with Touch ID or the passphrase and then stay open, so the owner is not asked again and again while developing
   (owner's decision, 19 Dec 2026). "Lock Roots" in the menu and Settings still locks. The tests turn it back on with
   ROOTS_AUTOLOCK=1. The data on disk stays encrypted either way. */
const autoLock = release || process.env.ROOTS_AUTOLOCK === '1';
module.exports = { RELEASE: release, AUTOLOCK: autoLock, protect: w => w.setContentProtection(release) };
