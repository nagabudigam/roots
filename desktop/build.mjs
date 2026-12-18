// Builds the Mac app: copies ../www in, makes the icon, packages "Roots.app" and a .dmg into dist/.
// Usage: node build.mjs [--copy-only] [--release] [--arch=arm64|x64|universal]
// --release: windows are blank in screenshots and screen sharing (privacy.js). Without it, screenshots work (builds for this Mac).
import { cpSync, rmSync, existsSync, mkdirSync, symlinkSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = n => process.argv.find(a => a.startsWith('--' + n));
const run = (cmd, args) => execFileSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();

rmSync(path.join(here, 'www'), { recursive: true, force: true });
cpSync(path.join(here, '..', 'www'), path.join(here, 'www'), { recursive: true, filter: f => !f.endsWith('sw.js') && !f.endsWith('.DS_Store') });
console.log('copied ../www');
writeFileSync(path.join(here, 'build-mode.json'), JSON.stringify({ release: !!arg('release') }) + '\n');
console.log(arg('release') ? 'release build: screenshots blocked' : 'development build: screenshots allowed');
if (arg('copy-only')) process.exit(0);

// icon: build/icon-1024.png -> build/icon.icns
const png = path.join(here, 'build', 'icon-1024.png'), icns = path.join(here, 'build', 'icon.icns'), set = path.join(here, 'build', 'icon.iconset');
if (!existsSync(png)) throw new Error('build/icon-1024.png is missing');
rmSync(set, { recursive: true, force: true }); mkdirSync(set);
for (const s of [16, 32, 128, 256, 512]) {
  run('sips', ['-z', String(s), String(s), png, '--out', path.join(set, `icon_${s}x${s}.png`)]);
  run('sips', ['-z', String(s * 2), String(s * 2), png, '--out', path.join(set, `icon_${s}x${s}@2x.png`)]);
}
run('iconutil', ['-c', 'icns', set, '-o', icns]); rmSync(set, { recursive: true, force: true });
console.log('icon made');

const { packager } = await import('@electron/packager');
const arch = (arg('arch') || '--arch=' + process.arch).split('=')[1];
const out = path.join(here, 'dist');
const [appDir] = await packager({
  dir: here, out, overwrite: true, platform: 'darwin', arch, asar: true, prune: true, quiet: true,
  name: 'Roots', appBundleId: 'app.familynetworth.tracker', appVersion: '1.2.3',
  appCategoryType: 'public.app-category.finance', icon: icns, appCopyright: 'Your data stays on this Mac.',
  extendInfo: { NSMicrophoneUsageDescription: 'Roots listens only while you speak a question to Ask Roots. The sound is turned into text by a model on this Mac and is never sent anywhere.' },
  ignore: [/^\/dist($|\/)/, /^\/build($|\/)/, /^\/build\.mjs$/, /^\/smoke\.js$/, /^\/ask-smoke\.js$/, /^\/signin-smoke\.js$/, /^\/\.gitignore$/, /^\/README\.md$/],
});
const appPath = path.join(appDir, readdirSync(appDir).find(f => f.endsWith('.app')));
console.log('app:', appPath);

// Sign it for this Mac ("ad hoc"): macOS on Apple chips will not start an app whose signature does not cover the whole bundle.
// Giving the app to other people without a warning needs an Apple Developer ID; pass it as --sign="Developer ID Application: …".
const identity = (arg('sign') || '--sign=-').split('=')[1];
run('codesign', ['--force', '--deep', '--sign', identity, appPath]);
run('codesign', ['--verify', '--deep', '--strict', appPath]);
console.log('signed:', identity === '-' ? 'for this Mac only (ad hoc)' : identity);

// disk image with a shortcut to Applications, so installing is one drag
const stage = path.join(out, 'dmg'), dmg = path.join(out, `Roots ${arch}.dmg`);
rmSync(stage, { recursive: true, force: true }); mkdirSync(stage); rmSync(dmg, { force: true });
run('ditto', [appPath, path.join(stage, path.basename(appPath))]);
symlinkSync('/Applications', path.join(stage, 'Applications'));
run('hdiutil', ['create', '-volname', 'Roots', '-srcfolder', stage, '-ov', '-format', 'UDZO', dmg]);
rmSync(stage, { recursive: true, force: true });
console.log('dmg:', dmg);
