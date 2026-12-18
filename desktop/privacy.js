// Private screen: in a release build every window is blank in screenshots, screen recordings and screen sharing.
// Builds for this Mac (npm start, npm run install-app) leave it off so the owner can take screenshots while developing.
// build.mjs writes build-mode.json; only `node build.mjs --release` (npm run build:release) sets release: true.
let release = false;
try { release = require('./build-mode.json').release === true; } catch (e) { release = false; }
module.exports = { RELEASE: release, protect: w => w.setContentProtection(release) };
