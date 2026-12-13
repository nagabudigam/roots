# Contributing to Roots

Thank you for helping. Roots holds a family's private finances, so the bar for privacy and care is high.

## Before you start

- Read [AGENTS.md](AGENTS.md) (the hard rules, short) and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) (setup, tests,
  conventions).
- For anything larger than a small fix, open an issue first and describe what you want to change.
- Security problems: do not open a public issue. See [docs/SECURITY.md](docs/SECURITY.md).

## The rules that are not up for debate

1. **No server and no network.** No new network calls, CDNs, web fonts, analytics or telemetry. The only network
   destinations are `127.0.0.1` for the local model.
2. **No new dependencies** in the app without discussion in an issue.
3. **Never use real financial data** in tests, screenshots, issues or pull requests. Use the built-in sample family.
4. **Plain English and Indian formats.** Write UI text for someone who has never used a finance app; show money as
   ₹ lakh / crore with `fmt()`.

## Making a change

1. Fork, branch from `main`.
2. Edit `www/index.html` (never `desktop/www/`) or `desktop/*.js`. Keep edits targeted; follow the block markers.
3. Run the parse check and the tests:

   ```bash
   node -e "const s=require('fs').readFileSync('www/index.html','utf8');for(const x of s.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(x[1]);console.log('parse ok')"
   cd desktop && npm run smoke && npm run signin-smoke
   ```

   Run `npm run ask-smoke` too if you touched Ask Roots or voice (needs Ollama or LM Studio).
4. For UI changes, attach before/after screenshots (light and dark) of the sample family.
5. Open a pull request that says what changed, why, and how you tested it. Mention any change to the saved record
   format or storage location.

## Using AI coding tools

Welcome, with the same rules. Review every line before you submit it, and make sure the agent followed
[AGENTS.md](AGENTS.md).

## Licence

The project licence is still to be chosen (see the README). By contributing you agree that your contribution will be
released under the licence the project adopts.
