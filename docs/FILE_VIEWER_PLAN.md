# Plan v2: Native Instant File Viewer — Blood-first edition

Status: **decisions locked, ready for Phase 0 spike on a machine with
Blood installed** (see §7 environment note). v1 (audit, viewer matrix,
Expo installs, roadmap) is folded in and revised by the Blood-ecosystem
research in §2–3.

Locked decisions: **scope = planned MVP** (images/video/audio/PDF/text/
URL + graceful fallback, recents/search, polished UI) ·
**platform = Android-first** (iOS-correct code paths via
`v.env.platform`) · **libraries = Blood-built first, everywhere a
Blood library genuinely fits** (this revision).

Goal: pick/open *any* file from the phone (or a URL) and preview it
**instantly, on-device**, in a beautiful native UI.

---

## 1. Codebase audit (unchanged from v1)

Blood + Blood Native **0.2.2** (latest npm) + Expo SDK 58/RN 0.88.
App code is `src/*.blood` only (`src/main.blood`, 74-line animation
demo; `src/main_tests.blood`, 2 tests). No picker/video/PDF/deps beyond
the template; `expo-file-system` installed but unused; ids still
`com.example.myapp`. `AGENTS.md` is the dev contract
(State/Msg/on/draw, keyed views, pure `draw`). Baseline in sandbox:
`npm ci` ✅ (13s) · `npm test` ❌ here — Blood compiler not installable
in this sandbox (§7); runs on the dev machine.

## 2. Blood ecosystem research (Dec 2026, verified by cloning/inspecting)

There are **three mutually incompatible renderers** in the Blood world.
A component library only works inside a framework that shares its
renderer — this drives every decision below.

| World | Renderer / draw type | Phone? | Key projects |
|---|---|---|---|
| **A. blood-native** (this repo) | React Native Fabric via Expo; `native.View<Msg>`, `native.Style`; hot reload; `v.native`/`v.call` bridges to Expo modules | ✅ iOS+Android+web preview | `erkamyaman/blood-native` 0.2.2 (Blood 0.0.23) |
| **B. Official `ui`** (Anomaly `pkg/ui`) | GPU canvas windows; `ui.View<Msg>`, `ui.Box`; FFI host (`allow_ffi`) | Desktop+web first; `pkg/ui/android` + `pkg/ui/ios` hosts exist but component libs target desktop/web | `anomalyco/blood` `pkg/ui`; libraries below |
| **C. Pure-Blood phone frameworks** | Own drawing or direct UIKit/JNI; no JS at all | ✅ phones, no Expo | `bone-native`, `venule` (below) |

### 2.1 UI component libraries you asked about (all World B — port, don't depend)

| Library | What it is | Renderer | Verdict for this app |
|---|---|---|---|
| **withden/blood-ui** ("BloodUI") | MIT, ★12, Blood 0.0.23 registry (shadcn-style, agent-first copy-in): Theme(zinc tokens), Spacing(4pt), Radius, Typography(Geist), Box, Button, Card, Badge, Sheet, Dialog, Accordion, Divider, Switch, Toast, Icon(Lucide 24×24) | `ui.View` (deps `ui`, `ui.web`, FFI) | **Port the recipes** into `src/ui/*` on `native.*` — its registry is explicitly designed for copy-and-adapt. MIT ✅ |
| **Porabuild/BloodHeroUI** | ★77, v0.1.6: 74 typed controls, 245 Lucide icons, shared themes; adapters: desktop/web/terminal only | `ui.View` (`hero.*`, deps `ui`,`ui.app`) | **Port patterns + icon set**; richest control catalogue to mine (inputs, overlays, data display) |
| **dazacode/bloodcn** | MIT, ★10: shadcn/ui port — 61 components, 8 themes ×light/dark, pinned Blood 0.0.23, headless tests | `ui.View` (deps `ui`) | **Port patterns**: Sidebar, Command(→file search), DataTable(→CSV/files), Carousel(→image gallery), Dialog/Sheet/Toast |
| **Mail-0/BloodUI** (different project, same name) | ★140: GPUI (Zed's UI) replicated in Blood; headless runtime + desktop GPU hosts, C ABI/Rust compat crate; license listed "Other" | own GPUI-style runtime | **Reference only** (layout/test ideas). Desktop/headless, unclear license — do not copy code |
| **devagrawal09/clots** | ★27: ReactiveScript→Blood generator on official `ui`, **macOS only** | `ui.View` | Skip |

➡️ None of these can be a `package.blood` dependency here: they draw
`ui.View`, we draw `native.View`. What transfers 1:1 is **design**:
tokens (zinc/Geist/4pt spacing/radii), component recipes, Lucide icon
paths, light/dark theme structure. We rebuild them as Blood-original
components in `src/ui/` using `native.Style` + `v.svg`/`v.icon` —
same copy-adapt spirit as withden's registry, MIT-attributed.

### 2.2 Alternative phone frameworks (World C — switching cost, not libs)

| Framework | Highlights | Gaps for a file viewer |
|---|---|---|
| **tuancookiez-hub/bone-native** (MIT, ★74) | Pure Blood: ObjC→UIKit, JNI→Android views; real iOS picker (`UIDocumentPicker`, PHPicker, camera), Android `GET_CONTENT`/`OPEN_DOCUMENT`, Android WebView + MediaPlayer/TextureView frames, images, TestFlight-proven on a real iPhone; API deliberately mirrors blood-native (`bone.View`) | **No PDF** (no PdfRenderer); Android arm64-only, emulator-only so far; iOS needs a Mac; no hot reload; switching = new skeleton + hand-written bridges |
| **samar-58/venule** (MIT, npm, v0.0.5) | Own Metal/Vulkan UI, `venule dev` reload, `Phone.pick_file/share_file`, camera, maps, web+video, sound, SQLite; ~2MB Android | Missing: SVG, animated GIF, selectable text, **PDF**; no reload on real iPhone; own-drawn (non-native) views |
| **vein** (atresnjo) | Real UIKit/AppKit views | iPhone/Mac only — no Android |
| Official `ui` + `ui.android`/`ui.ios` | GPU canvas on Android/iOS exists (`pkg/ui/android`, `pkg/ui/ios`) | Desktop-first maturity; picker/PDF/video/webview would be hand-built FFI bridges |

➡️ **Recommendation: stay on blood-native (World A)** — it's this repo,
it hot-reloads, its Expo bridges give picker/PDF/video *now*, and
World-C switches trade those away for unbuilt PDF bridges. Revisit
only if "zero JavaScript" becomes a hard requirement (then venule is
the closest fit, bone-native the purest). `vein`/`bloodcell`: skip.

### 2.3 Pure-Blood logic packages (Anomaly official `pkg/*`, `caps: []`)

Host-agnostic Blood code — the libraries we **can** genuinely use
inside this app, each gated by a compile spike (§6 Phase 0). All MIT
(anomalyco/blood), fetched matching Blood 0.0.23 via `blood pkg add`.

| Package | Use in viewer | Notes |
|---|---|---|
| `csv` | CSV/TSV → table view | Pure, no deps |
| `md` (+`ansi`,`html`) | Markdown/GFM parsing for `.md` preview | Pure; renders HTML/ANSI — spike its block API, else map blocks ourselves |
| `pdf` | PDF page-tree/metadata + **raw text extraction** (search/text-preview fallback, esp. web) | Pure-Blood PDF 1.4–1.7 reader; **not a renderer** |
| `zip`, `tar` | Archive listing (+entry sizes) without JSZip | Pure bounded codecs; decompression via `std.compress` |
| `syntax` | Code highlighting (13 languages, zero-alloc lexer) | Token colours → `v.rich` spans |
| `fuzzy` | Recents search ranking (Smith-Waterman scorer) | Zero-alloc warm matcher |
| `image` | Probe dimensions/format; thumbnail prep | Pure decode/resize — spike perf; default to native `v.image` |
| `svg` (+`xml`,`color`) | Parse SVG path data for `v.svg` icons/previews | Phase 2 |
| `html`, `xml` | Entity/URL handling; OOXML (`docx/xlsx`) XML text skim | Phase 2 |
| `regex`, `diff` | Find-in-text; text-diff viewer | Phase 2 |
| `motion`, `color` | Optional helpers | blood-native springs already built-in; low priority |

Excluded: `monikalnbo/blood-kit` et al. community kits — APACHENC-1.0
(source-available, *not* OSI open source) + `caps`-heavy; incompatible
with this MIT repo's licensing. `bloody-mrkdwn` (CommonMark parser) is
the backup if official `md`'s API doesn't fit.

**Integration mechanism (spike-proven in Phase 0):** `blood pkg add
<name>` → deps land as workspace/path deps resolvable by the
blood-native host project (`tools/project.mjs` generates
`workspace.blood`; toolchain pinned 0.0.23). Fallback if the harness
rejects `.Blood` deps: vendor the package source under
`src/vendor/<pkg>/` as a `.Path` dep (safe: `caps: []`, no FFI —
`diff` is the exception, it declares FFI symbols, so it's spike-last).

## 3. File-type matrix (revised: Blood logic + native rendering)

| Type | Logic (Blood pkg) | Rendering |
|---|---|---|
| Images | `image` pkg probe (spike) | `v.image` native; contain⇄cover; gallery swipe |
| Video | — | `expo-video` via `v.native` + player object |
| Audio | — (no Blood phone player; official `audio` is synthesis) | `expo-audio` via JS shim, custom Blood player UI |
| PDF | **`pdf` pkg**: pages/metadata/text extraction | `react-native-pdf` via `v.native` (spike; no Blood phone PDF renderer exists in any world — bone has no PdfRenderer) |
| Text/code | `syntax` lexer; `regex` find (Ph2) | Monospace scroll, `v.rich` coloured spans, line numbers |
| Markdown | `md` pkg | Block-mapped native text (headings/bold/code/lists) |
| CSV/TSV | `csv` pkg | Native table (sticky header row, virtualised) |
| HTML/URL | `html` pkg (entities/urls) | `@expo/dom-webview` via `v.native` |
| zip/tar | `zip`/`tar` pkgs: entry list | Native list; tap entry → open extracted/preview where possible (Ph2) |
| Office/unknown | `xml` pkg skim (Ph2) | Fallback card: meta + Open-with/Share (`expo-sharing` shim) |

Expo capability installs (SDK 58, unchanged from v1):
`expo-document-picker`, `expo-image-picker`, `expo-video`,
`expo-audio`, `react-native-pdf`, `@expo/dom-webview`,
`expo-sharing`, `expo-clipboard` (+ thin `services.add('files',…)`
shim in `index.js`). New native modules ⇒ **dev build required**
(Expo Go only covers Blood-only iterations).

## 4. UI system (ported Blood design systems → native views)

New `src/ui/` component layer, recipes adapted from withden/BloodUI +
BloodHeroUI + bloodcn (MIT attribution kept), drawn with
`native.Style`/`v.svg`:

- **Tokens** (`theme.blood`): semantic colours (light/dark via
  `v.env.dark`), 4pt spacing scale, radius scale, type scale —
  brand-tinted: blood red `#D62345`→coral `#FF725E` gradients on
  withden-style zinc neutrals; category accents per type.
- **Components**: `Button` (primary/ghost/destructive, press_scale),
  `Card`, `Badge` (type pills), `Sheet` (open-URL/actions — or native
  `v.screen` sheet), `Dialog` (confirm delete), `Toast` (saved/opened),
  `Switch` (grid⇄list), `Divider`, `Icon` (Lucide paths via `v.svg`,
  tinted per state — from BloodHeroUI's 245-icon set), `SearchField`
  (native field + fuzzy ranking), `DataTable` (CSV), `Carousel`
  (image gallery), `Sidebar`-style filter rail on wide screens.
- **Motion**: native springs (SNAPPY/BOUNCY), haptics, reuse demo's
  pulse stage as the empty-library hero.
- **Screens**: Library home → full-screen Viewer (glass toolbar,
  per-kind chrome) → Open-URL sheet → fallback card (§3).

## 5. Architecture

```
src/main.blood      State, Msg, on, draw, init (load recents)
src/model.blood     FileKind/FileItem, classify(), fmt_size()
src/theme.blood     tokens (ported) + category accents
src/ui/*.blood      Button/Card/Badge/Sheet/Toast/Icon/SearchField…
src/home.blood      hero, search (fuzzy pkg), chips, recents list/feed
src/viewer.blood    chrome + per-kind bodies (image/video/audio/pdf/text…)
src/render/*.blood  csv table (csv pkg), md blocks (md pkg),
                    code view (syntax pkg), pdf text (pdf pkg), archives (zip/tar)
index.js            services.add('files', …) shim: picker/fs/share/audio
package.blood deps  native (Path) + anomaly pkgs (csv, md, pdf, zip,
                    tar, syntax, fuzzy, image, html, xml, …) — spike-gated
```

Recents persist via `cmds.save`/`v.load` (JSON). Lists virtualised
(`v.list`/`v.feed`) with stable per-file keys. Tests per `AGENTS.md`:
classification, search/filter, picker-reply→open, per-viewer states,
CSV/MD/syntax rendering against pkg outputs, fallback kinds.

## 6. Roadmap

- **Phase 0 — Spikes (dev machine w/ Blood 0.0.23 + clang):**
  0a. Baseline `npm test` green.
  0b. **Blood-pkg spike**: `blood pkg add csv md pdf zip tar syntax
  fuzzy image html xml svg` (matching 0.0.23); wire deps; `blood check`
  + a test exercising csv-parse/syntax-lex/fuzzy-score/pdf-text under
  the blood-native harness; record per-pkg pass/fail in
  `docs/SPIKE_RESULTS.md`; vendor any that need it.
  0c. **UI-port spike**: port withden Theme/Button/Card/Badge + 6 Lucide
  icons to `native.*`; verify in web preview + test sketch.
  0d. **Expo-bridge spike**: picker/video/PDF/webview/audio/sharing +
  `index.js` shim; Android dev build. **PDF go/no-go** (`react-native-pdf`
  expected; `pdf` pkg text view is the built-in fallback).
- **Phase 1 — MVP:** Library + recents/search/filter, picker/photos/
  camera entry, viewers (image/video/audio/PDF/text/code/md/csv),
  URL sheet, archive listing, fallback open/share, dark mode, tests,
  app rename + tab icons.
- **Phase 2:** Media-library browse, share-in/deep links, find-in-text
  (`regex`), diff viewer, SVG previews (`svg` pkg), OOXML text skim
  (`xml` pkg), pinch-zoom, iPad two-pane.
- **Phase 3:** Release builds (EAS/`expo run:*`), store assets, README.

## 7. Environment & risks

- ⚠️ **This sandbox cannot compile Blood**: Blood 0.0.23 release assets
  are unreachable here (host not allow-listed) and no clang is present;
  `npm test` → "Blood is not installed". Code + tests are written here,
  verified on the dev machine (commands in §6). Nothing is claimed
  "working" until `blood check`/`npm test` pass there.
- Toolchain pin: blood-native 0.2.2 = Blood **0.0.23**; use matching
  pkg releases, not `dev`-branch APIs (0.0.24/0.0.25 exist — upgrade is
  a separate, deliberate step).
- `diff` pkg declares FFI — spike-last; everything else above is
  `caps: []` pure Blood.
- Licences: anomalyco pkgs + withden/blood-ui + BloodHeroUI + bloodcn
  patterns are MIT (keep attribution); Mail-0/BloodUI = "Other" →
  reference only; blood-kit APACHENC → excluded.
- Large files: cap text/PDF-text reads; virtualise lists; never block
  `draw`.
