# Third-party notices

Roots is released under the MIT licence (see [LICENSE](LICENSE)). It includes or depends on the following third-party work, which keeps its own licence.

## Lucide icons (inlined SVG path data in `www/index.html`)

ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

Portions from Feather icons: MIT License, Copyright (c) 2013-2022 Cole Bemis.

## Geist font (`www/fonts/geist.woff2`)

SIL Open Font License 1.1. The full licence text is in [`www/fonts/GEIST-LICENSE.txt`](www/fonts/GEIST-LICENSE.txt).

## pdf.js (`www/vendor/pdfjs/`)

Apache License 2.0. Copyright Mozilla Foundation and pdf.js contributors. Version 6.5.438 (npm `pdfjs-dist`), unmodified
`build/pdf.min.mjs`, `build/pdf.worker.min.mjs` and `cmaps/`. The full licence text is in
[`www/vendor/pdfjs/LICENSE`](www/vendor/pdfjs/LICENSE). Used only to read the text of policy files on the Mac; it makes no
network requests.

## Electron and build tools (not part of the source, used to run and package it)

- Electron: MIT License, Copyright (c) Electron contributors and GitHub Inc.
- @electron/packager: BSD-2-Clause.

The packaged Mac app also contains Chromium and Node.js, under their own licences; Electron ships those notices inside the app bundle (`LICENSES.chromium.html`).

## Not included

Roots does not ship any language model or voice. Models you download with Ollama or LM Studio (for example Gemma) and macOS voices are covered by their own terms.
