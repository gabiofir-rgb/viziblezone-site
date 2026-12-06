# VZ PTT site fix

The six company pages and the standalone hillside scene form the published site. The home page follows the accepted first-screen table. Group push-to-talk leads the product page, with team location and a responder-initiated emergency call as the secondary capabilities. The work starts at `07b21980` on `agent/vz-site-fix-0612`. [Accepted Astra review](ASTRA_SITE_REVIEW_20261206.md)

## Changes against the ranked review

| Rank | Change |
| --- | --- |
| 1 | Home uses the exact title, H1, lead, qualified voice range and two action labels. The pilot action opens Contact. The demonstration action opens the group-PTT scene on How it works. |
| 2 | Removed the combined voice/data offer and trapped-person channel from the pages, metadata, screen-reader descriptions, canvas captions and reachable scene options. |
| 3 | Home, Product and Field measurements carry “Voice reaches up to 1 km in open line of sight.” Indoor reception depends on the site. The field page describes the qualitative indoor voice and emergency-call checks and what a team can try in its pilot. |
| 4 | The header and footer use the five approved destinations. The four former market URLs have permanent redirects to the product, covering both the extensionless and HTML paths. Company contains the review’s one-sentence origin question and its link to today’s PTT work. |
| 5 | Home and Product use desktop and mobile stills rendered from the existing group-PTT scene. Both demonstration routes run the same hillside scene with its captions, comparison and playback controls. The local assembly script copies only the reviewed scene and kit into a fresh publish tree. |
| 6 | Product opens with the responder and the coverage loss. Group voice and nearby-phone discovery come before location and the emergency call. The range answer links to field conditions. The pilot action is visible beside the lead on phones. |
| 7 | Company keeps Gabi’s approved Motorola Solutions line, expertise-based team bios and one company-wide “30+ patents” statement. Calendar milestones, customer endorsements and individual patent counts were removed. The footer reads “© Vizible Zone Ltd.” |
| 8 | The next section on Home gives the direction once, using the exact sentence about phone sensors and connected devices. It fits in the opening viewport at both requested sizes. |
| 9 | Contact asks for the organisation, operating setting, coverage problem and phones in use. “Email the VZ PTT team” opens a prefilled draft. The visible address remains selectable. The current-page pilot navigation link takes the visitor to the email button. |
| 10 | Every page has a title, description and Open Graph title, description and absolute image URL. The image is a byte-for-byte copy of the supplied company banner. The text pages use a quiet map detail from the supplied contact sheet. Only the two demonstration routes load the scene engine. Keyboard focus on dark sections uses a white outline. |

The original Overpass fonts, palette, logo, grid, menu disclosure, team portraits and hillside illustration supply the design. Modern Web Guidance informed the keyboard-focus check. The site has no external runtime dependencies.

## Material left out

- Numeric voice, SOS, wake-up and message-latency timings. The prior site describes indoor checks, but this repository supplies no underlying timing record to cite. The approved open-line-of-sight voice range is the only performance figure.
- Data reach, bundled voice/data, media sharing, private-group admission, wake-up behaviour, automatic rescue, city alerts, shelters and handset integration. The optional duplex, combined voice/data and friendly-identification roadmap offers were also omitted.
- Active compound, automotive, consumer-phone and tracing offers. The four prior market pages, thirteen superseded standalone simulations, extra hillside options, obsolete stills, driving-film players and all eight poster files were removed. The old catalogue sync, investment pitch, AI workflow inventory, dated timeline and customer/programme proof were removed from the buyer’s path.

## Verification

| Check | Result |
| --- | --- |
| Offline strings | 18 published text files scanned, zero prohibited product claims. The scan includes HTML, JavaScript, CSS, SVG, both TXT files and the hosting rules. |
| Offline links | 7 pages, 127 internal hrefs, 11 fragment references, 47 asset references and 8 permanent-redirect rules. All resolved. Fragment references are a subset of the href count. |
| Negative checks in a temporary copy | All 27 planted JavaScript claims and one claim split across HTML tags failed. A missing file and a missing fragment also failed. |
| Browser previews | 7 pages × 2 viewports, 14 PNGs. Navigation order, the mobile disclosure and Escape, page metadata, the pilot action, prefilled email, PTT controls and text-page resource loads passed. |
| Additional layout and playback checks | All 7 pages fit at widths of 320, 768 and 1024 pixels. The hillside scene advanced with ordinary motion enabled. |

The year check preserves two inherited non-marketing records. The Overpass licence retains its original copyright and licence dates, and the security contact retains its machine-readable expiry. The test reads both files and checks for additional dates. It also recognises the SVG namespace, original map coordinates and years embedded in asset filenames. Calendar years in public page copy or snippets fail.

Screenshots use the exact named viewport dimensions and the reduced-motion setting, which gives a stable, labelled scene frame. The pilot test inspected the draft recipient, subject and body locally. [All screenshots](site-fix-screens/)

## Reproduce locally

From the checkout root, assemble the same public tree used by the offline tests and static server. Source documents, tests and screenshots stay outside that tree.

```sh
./sync-sims.sh
node tests/strings.mjs
python3 tests/links.py
python3 -m http.server 8766 --bind 127.0.0.1 --directory dist
```

With the server running, capture the previews from another shell in the checkout root.

```sh
export NODE_PATH="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
export PLAYWRIGHT_BROWSERS_PATH="$HOME/fable-staging/.voice/home/.cache/ms-playwright"
export VZ_CHROME=/usr/bin/google-chrome
node tests/preview.cjs
```

The offline tests use only Node.js and Python standard libraries. The preview uses the installed Playwright 1.62.1 (Apache-2.0) and Google Chrome 156.0.8078.79 (Google Chrome terms). The installed Chrome executable works with the available Playwright runtime. No new package is required.
