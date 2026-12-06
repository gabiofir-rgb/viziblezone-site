# VIZIBLE ZONE • LinkedIn review draft

Open `animation.html` directly in Chrome for the silent, single-play film. It holds the last frame at 65 seconds. The square layout places the artwork above the caption. Scene 7 presents its three lines one at a time. Scenes 8 and 9 divide their sentences across consecutive captions, preserving wording and punctuation within eight words per frame. Both banners use the complete closing sentence.

## Site brand sources

- `assets/css/main.css` defines the background (`--ink`, `--ink-2`), contour lines (`--line-dark`, `--muted`), text (`--paper`), accent (`--mustard`) and Archivo body family (`--body`). The film uses opacity for secondary marks.
- `templates/base.mustache` selects Archivo weight 600 from Google Fonts and uses `assets/logo.svg` for the site logo. The same SVG is embedded byte-for-byte in the film and used for both banners.
- The site references its font by URL. The HTML embeds the unmodified Archivo 600 TrueType face from that provider so playback works offline. Its copyright and full SIL Open Font License 1.1 are embedded in the HTML. [Archivo licence](https://github.com/google/fonts/blob/main/ofl/archivo/OFL.txt) · [Font request](https://fonts.googleapis.com/css2?family=Archivo:wght@600&display=swap)

## Render and verify

From this folder, with Node, Playwright, its recording helper, a compatible Chrome/Chromium, ffmpeg and ffprobe available:

```sh
node render.js
node test.js
```

For the installed tools in the review environment, these environment settings were used before the commands above:

```sh
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
export PLAYWRIGHT_BROWSERS_PATH="$HOME/fable-staging/.voice/home/.cache/ms-playwright"
export VZ_CHROME=/usr/bin/google-chrome
```

The renderer records each native viewport in real time and closes the browser context to finalize the recording. FFmpeg locates the first dark frame after the light leader, encodes 25 fps H.264 with fast-start metadata, and extracts the contact sheet from the landscape MP4. PNG banners are native-size browser screenshots. [Playwright video documentation](https://playwright.dev/docs/videos)

| Tool | Licence used |
|---|---|
| Node.js 22.23.5 | MIT, with separately licensed bundled components |
| Playwright 1.62.1 | Apache-2.0 |
| Google Chrome 156.0.8078.79, installed render host | Google Chrome terms, including Chromium and third-party open-source components |
| FFmpeg and ffprobe 6.1.1 | Local build reports GPL-2.0-or-later via `ffmpeg -L` |
| libx264 | GPL-2.0-or-later, per the installed package copyright |
| Archivo 600 | SIL Open Font License 1.1 |

The animation uses browser SVG, CSS and native JavaScript. [Node licence](https://github.com/nodejs/node/blob/main/LICENSE) · [Playwright licence](https://github.com/microsoft/playwright/blob/main/LICENSE) · [Chrome terms](https://www.google.com/chrome/terms/) · [FFmpeg licensing](https://ffmpeg.org/legal.html)

## Deliverable checks

| Brief | Files | Verification |
|---|---|---|
| D1 | `animation.html` | Headless cue and geometry checks at 1920×1080, 1080×1080, 390×844 and 390×219. Both exported durations checked with ffprobe. |
| D2 | `animation.html`, `contact-sheet.png` | Exact-copy test and visual review of the nine scenes. Radar distance and direction use spacing and bearings. Scene 7 uses only the approved text and the caption rule. |
| D3 | `render.js`, `landscape.mp4`, `square.mp4`, `contact-sheet.png` | ffprobe checks a single H.264 video stream, yuv420p, dimensions, duration and size cap. The sheet contains nine frames in reading order. |
| D4 | `personal.png`, `company.png` | Banner-mode copy, left clearance and PNG dimensions checked. Text starts at 30% of canvas width. |
| D5 | `NOTES.md` | Brand files, font notice, tool licences, render commands and measured output inventory checked against source and local tools. |
| D6 | `test.js` | Samples each quarter-second and every scene midpoint. Traverses all visible text, checks word bounds and logo clearance, and compares consecutive captions with the exact approved scene copy. |

## Measured exports

| File | Dimensions | Duration | Bytes |
|---|---|---:|---:|
| landscape.mp4 | 1920×1080 | 65.000 s | 7,290,279 |
| square.mp4 | 1080×1080 | 65.000 s | 4,547,309 |
| contact-sheet.png | 1440×810 | — | 406,285 |
| personal.png | 1584×396 | — | 81,133 |
| company.png | 1128×191 | — | 39,198 |

The final test run passed, including playback timing, embedded logo identity, copy, word count, overlap, viewport bounds and media checks.
