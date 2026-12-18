# Security

Roots holds a family's complete financial picture: account numbers, nominees, where papers are kept, insurance
policies, loans and goals. This document says what the app protects, against whom, and where the limits are.

## Reporting a vulnerability

Please **do not open a public issue** for a security problem.

- Use GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**.
- Please do not open a public issue for a security problem.

Include the version (or commit), macOS version, steps to reproduce, and what an attacker gains. We aim to reply
within 7 days. There is no bug bounty.

---

## 1. What is protected

| Asset | Protection |
|---|---|
| The family record on disk (`roots.json`, daily copies, `localStorage` copy) | With sign-in on: AES-256-GCM with a random 32-byte data key; each slot wraps that key with a key from PBKDF2-SHA256 (600,000 iterations, 16-byte salt). Files mode `600`, folders `700`. |
| Backup files (`.json`) | Same encryption and slots as the record, when sign-in is on. |
| The data in memory | Locking zeroes the raw key bytes, drops the `CryptoKey` and sets `state = null`. Locks on screen lock, sleep, idle (1–60 minutes, default 5) and when the window closes (the app quits). |
| The screen | Release builds: `setContentProtection(true)`, the window is blank in screenshots, recordings and screen sharing. Development builds allow screenshots. |
| The network | The page cannot make any request except to the app's own files (`main.js`). The main process talks only to `127.0.0.1` (ports 11434, 1234, 8178). |
| The Mac | The renderer is sandboxed with context isolation; it sees only `window.rootsHost`. Camera, location, notifications from the page and other permissions are refused; the microphone is allowed for audio only. |
| Touch ID key | Encrypted with `safeStorage` (Keychain); released only after `promptTouchID`, and only if the passphrase was typed in the last 7 days and since the last restart. |
| Notifications | Never carry amounts (stripped in the page and again in `remind.js`). |

## 2. Threat model

| Threat | In scope? | Outcome |
|---|---|---|
| Someone picks up an unlocked, unattended Mac after Roots auto-locked | Yes | Needs a passphrase, passcode, recovery key or the owner's fingerprint. |
| A laptop is stolen, or the disk or a Time Machine backup is copied | Yes | With sign-in on, the data is encrypted. An attacker can attempt offline guessing at 600,000 PBKDF2 rounds per guess **against the weakest slot** (a family passcode can be as short as 8 characters). Without sign-in, everything is readable. |
| A backup file is shared or leaked | Yes | Same as above when sign-in was on when it was made. |
| Screen sharing or screenshots during a call | Yes | The window is excluded. |
| The app phoning home, telemetry, a compromised CDN | Yes | Nothing is fetched or sent; there are no remote resources. |
| A malicious statement file (CSV/XLSX) | Yes | Parsed in the sandboxed page by small, readable code; values are escaped with `esc()` before rendering. |
| A language-model answer trying to make the app do something | Yes | Model output is HTML-escaped; it can only suggest opening a page (`GO:`) or setting the Plan what-if amount (`DO:`). |
| Malware running as the same macOS user | **No** | It can read memory, log keystrokes, or impersonate the local model server. No desktop app can defend against this. |
| Someone who knows the passphrase, a passcode or the recovery words | **No** | That is a valid key by design. |
| A coerced fingerprint | **No** | Touch ID is a convenience; turn it off if this matters. |

## 3. What is **not** protected

Be clear about these with users:

1. **Excel exports are not encrypted.** Every investment, loan, policy, account number and nominee is in plain text.
   The app warns before the first export.
2. **The Family Report PDF is not encrypted.** Electron cannot password-protect a PDF. The app warns before the first
   export.
3. **Without sign-in, nothing is encrypted**: the record, daily copies and backups are plain JSON (mode `600`).
4. **Copies made before sign-in was turned on stay plain** until removed. The setup wizard offers to delete plain
   daily copies (`data:dropPlain`) and a plain safety copy; backup files the user saved elsewhere are not touched.
5. **Some metadata is in clear text** in every sealed record and backup: `app`, `v`, `savedAt`, `who` (the name on
   the sign-in screen), and each slot's kind and name (`n`), so the "Who's opening?" screen can list people before
   unlocking. Amounts and holdings are not visible (`signin-smoke.js` checks this).
6. **Theme and reminder bookkeeping** (`theme.json`, `reminded.json`, `touchid.json`) are outside the encrypted record.
   `reminded.json` holds item ids and dates only; `touchid.json` holds Keychain-encrypted blobs and timestamps.
7. **Touch ID is an app-level gate, not a hardware-bound key.** The data key is stored encrypted by `safeStorage`
   (a Keychain item for the app); `promptTouchID` is checked by the app before it decrypts. Code running as the app's
   identity could skip the prompt.
8. **Ad-hoc signing.** The build is signed with `codesign --sign -`, without hardened runtime, and is not notarised.
   Users cannot verify who built it, and Gatekeeper warns on other Macs. Keychain access is tied to the ad-hoc
   identity, so a rebuilt app may report Touch ID as `changed` and ask for the passphrase.
9. **No auto-update.** Security fixes reach users only when they install a new `.dmg`.
10. **The local model server is trusted.** Roots sends the family's numbers (but never the encrypted file or keys) to
    whatever answers on `127.0.0.1:11434` or `:1234`. If the user runs a model that is forwarded to a cloud service
    by that server (for example an Ollama "cloud" model), the prompt leaves the Mac. Roots cannot detect this.
11. **Memory after lock.** Keys are zeroed, but JavaScript strings built from the data can stay in the heap until
    garbage-collected.
12. **Recovery depends on the user.** Nobody can reset a forgotten passphrase. If the recovery key and every
    passcode are lost too, the data is gone.

## 4. Known issues to fix

| # | Issue | Where | Impact |
|---|---|---|---|
| S1 | ~~Recovery words list had 254 words, but each word is picked with a random byte (0–255), so about 1 key in 6 held an unusable word.~~ **Fixed:** the list now has 256 unique words, and `signin-smoke.js` checks this. | `www/index.html` `RWORDS`, `recWords` | Fixed |
| S2 | No Content-Security-Policy in `index.html`. The network block in `main.js` covers requests, but a CSP (`default-src 'self' app:`; `script-src 'self' 'unsafe-inline'` until scripts move out) adds defence in depth against injected markup. | `www/index.html` `<head>` | Low–medium |
| S3 | The request filter also allows `file:` URLs. The page has no need for them. | `main.js` `onBeforeRequest` | Low: tighten to `app:`, `blob:`, `data:` (plus `devtools:` unpackaged). |
| S4 | The legacy v1 lock (one password, PBKDF2 310,000, "Remove the password lock") is still reachable in code (`setLock`, `removeLock`) (`smoke.js` now uses the v2 setup). | `index.html` click handler | Low: v1 records migrate on sign-in; remove the old UI path once tests move to v2. |
| S5 | Hardened runtime and notarisation are not set up. | `build.mjs` | Medium for distribution. Add `--options runtime` and entitlements (microphone), and notarise with a Developer ID. |
| S6 | Family passcodes need only 8 characters; the passphrase strength meter is a heuristic. | `sgAct('sgMem')`, `passScore()` | Medium for stolen-file attacks; consider a stronger minimum or a meter for passcodes too. |

## 5. Security invariants (must never regress)

These are checked in review and, where possible, by the smoke tests:

- The page loads only from `app://family/`; `onBeforeRequest` blocks everything else (`smoke.js` checks a fetch to
  `https://example.com` is blocked).
- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` on every window; `devTools` only when not packaged.
- `setContentProtection(true)` on every window, including child windows, in release builds (`npm run build:release`).
  Development builds for this Mac leave it off so screenshots work; see `desktop/privacy.js`.
- The only network destinations in the main process are `127.0.0.1` ports 11434, 1234 and 8178.
- No remote script, style, font or image anywhere in `www/`.
- Every file Roots writes in its data folder is mode `600`; the folders are `700`; writes are atomic.
- With sign-in on, nothing with amounts or holding names is written unencrypted to the data folder
  (`signin-smoke.js`).
- Locking drops the key and `state` (`signin-smoke.js`).
- IPC handlers that change state check the sender is the main window, and validate and bound every argument.
- Model output is escaped before display and can only trigger `GO`/`DO` actions.
- Notifications never include amounts.
- Unencrypted exports (Excel, PDF) always show a warning before the first export.

## 6. Cryptography summary

| Item | Value |
|---|---|
| Data cipher | AES-GCM, 256-bit key, 96-bit random IV per save |
| Data key | 32 random bytes (`crypto.getRandomValues`) |
| Key wrapping | AES-GCM with a KEK from PBKDF2-HMAC-SHA256, 600,000 iterations, 128-bit random salt per slot |
| Slots | `pass` (owner passphrase), `rec` (24 words, normalised to lower-case letters), `mem` (per member) |
| Legacy v1 | PBKDF2-SHA256 310,000 → AES-GCM; migrated to v2 on sign-in |
| Touch ID | `safeStorage.encryptString(base64 data key)`; passphrase every 7 days and after restart |
| Implementation | WebCrypto in the sandboxed renderer; no custom primitives |
