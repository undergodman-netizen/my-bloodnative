# Plan: Native Instant File Viewer ("Blood Viewer")

Status: **for approval — no app code changed yet.** Next step after approval:
Phase 0 spike, then Phase 1 MVP, committed incrementally to this branch.

Goal: pick/open *any* file from the phone (or a URL) and preview it
**instantly, on-device, in a beautiful native UI** — images, video, audio,
PDF, text/code, web pages — with graceful "open with…" handling for formats
that have no in-app renderer (Office, archives, unknown binaries).

---

## 1. Codebase audit (what exists today)

| Area | Finding |
|---|---|
| Stack | **Blood language + Blood Native 0.2.2 + Expo SDK 58 / RN 0.88 / React 19.** App code is `src/*.blood` only — no React components, no JSX, no DOM (`AGENTS.md`). |
| App code | One screen: `src/main.blood` (74 lines) — a spring/pulse animation demo with `State { pulses, playing }`, `Msg { Pulse, Toggle }`, `on`, `draw`. No navigation, lists, search, files, or persistence yet. |
| Tests | `src/main_tests.blood` (2 tests, `native.Test` phone-less harness) — good pattern to keep: a test with every change. |
| Deps (`package.json`) | `blood-native@^0.2.2` (**already the latest npm release**), `expo~58.1.0`, `expo-file-system~58.0.18` (installed, **unused in src**), `expo-haptics`, `expo-splash-screen`, `expo-system-ui`, `react-native-svg`. No picker / video / PDF / webview yet. |
| Config | `app.json`: slug/name still `my-app`, scheme `myapp`, ids `com.example.myapp` (must change before publishing), plugins `blood-native` + splash. `metro.config.js` already wired via `withBloodNative`. |
| Assets | 6 unused template PNGs (icon/splash, light+dark). No tab icons yet — Android tabs need a PNG per tab in `assets/`. |
| Scripts | `npm start` (Expo), `npm test`, `npm run web` (port 4800 browser preview), `npm run doctor`. README's Expo-Go tunnel workflow works for today's demo, but **will not work once new native modules are added** (needs a dev/own build — see §5). |
| Repo hygiene | Single commit, clean tree, `AGENTS.md` is the dev contract (State/Msg/on/draw, keyed views, `draw` is pure, work declared in `draw`). Any implementation must follow it. |

**Strengths to reuse:** real native views via Fabric (no WebView UI), built-in
springs (`native.BOUNCY/SNAPPY/SMOOTH`), native stack screens + tab bar,
virtualised `v.list`/`v.feed`, `v.image` (remote/`asset:`/`file://`),
`v.svg` icons, dark-mode env, haptics, `cmds.save`/`v.load` persistence,
`cmds.share`/`open_url`/`copy_text`, and the `v.native(...)` bridge for
other libraries' native views + `v.call(module, method, jsonArgs)` bridge
for any installed Expo module. That is everything a file viewer needs as
the *shell* — the work is the file plumbing + renderers + design.

**About "install a UI library":** React UI kits cannot be dropped in —
there is no React render path to host them. Blood Native *is* the UI
framework; screens are composed from its views/styles, and third-party
capabilities are reached only through `v.native` (views: video, PDF,
web) and `v.call` (modules: picker, file-system, sharing). So we will
**not** install Tamagui/NativePaper/etc.; instead we build a small
Blood design system (shared `Style` consts like the demo's `BUTTON`)
and install capability libraries only (§4–5).

## 2. Product shape

**Instant** = no upload, no account, no waiting: tap → system picker →
preview opens in <1s for typical files; everything stays on-device.

Entry points (MVP): big "Open a file" CTA (system document picker,
multi-select, `*/*`), "Photos" (image picker), "Camera" (capture → view),
paste/open-by-URL field. Later: incoming share-intent + deep links
(`v.on_link` is already supported), `npm run web` drag-&-drop.

Screens (all native, spring-animated):

1. **Library (home)** — hero card ("Open anything. Instantly."), recent
   files (persisted), search field, category chips
   (All · Images · Video · Audio · Docs · Text), list/grid toggle,
   pull-to-refresh. Thumbnails: real images via `v.image`, colour-coded
   type badges for the rest.
2. **Viewer (full-screen push)** — per-type renderer (§3) inside custom
   chrome: filename, type/size meta, floating glass toolbar (share,
   open-externally, copy path, delete from recents), zoom/fit toggle for
   images, play/pause for media, page count for PDF.
3. **Open URL (sheet)** — URL field + Go; loads in the web viewer; also
   accepts direct links to pdf/image/text files.
4. **Fallback card** — for unsupported types: icon, name, size, MIME,
   "Open with…" (system/share sheet) + Share. Never a dead end.

Design language: keep the demo's identity — blood red `#D62345` → coral
`#FF725E` gradients, warm paper `#F8F4F3` / dark `#100B0C`, ink text,
rounded cards (14–20pt), soft shadows, uppercase micro-labels
(11–12pt, letter-spaced). Category accent colours: Images = violet,
Video = red, Audio = amber, PDF/Docs = blue, Text/Code = green,
Archive/Unknown = grey. Motion: `press_scale` on cards/buttons,
`native.SNAPPY` screen/toolbar transitions, `BOUNCY` hero pulse (reuse
the demo stage, shrunk, as the empty-home hero), haptics on
pick/open. Full dark-mode parity via `v.env.dark`; SF Symbols on iOS +
PNG icons on Android for tabs/toolbars (`v.icon`/`v.svg` tints one PNG
three ways).

## 3. File-type matrix (renderer per type)

| Type | MVP renderer | Bridge | Notes |
|---|---|---|---|
| Images jpg/png/gif/webp/heic/svg | `v.image` native view, contain⇄cover toggle, swipe between recents | built-in | SVG files: `v.image` too; pinch-zoom is Phase 2 (needs gesture native view). |
| Video mp4/mov/m4v/webm | `expo-video` via `v.native("clip", "ExpoVideo.VideoView" / "ExpoVideo.SurfaceVideoView", …)` + `v.prop_object("player", "ExpoVideo", "VideoPlayer", …)`; play/pause/fullscreen via `cmds.view_call` | `v.native` + `v.prop_object` | View name is platform-split in SDK 58 — branch on `v.env.platform`. Documented pattern in Blood Native guide. |
| Audio mp3/m4a/wav/ogg | `expo-audio` player via a small JS shim module (`services.add`), custom Blood UI (animated bars, seek) | `v.call("audio", …)` | Spike decides `expo-audio` (SDK 58 successor) vs `expo-av`. |
| PDF | `react-native-pdf` via `v.native` (Fabric component `RNPDFPdfView`, source via `v.prop_object`), page/`onLoadComplete` events → page counter | `v.native` | Most proven option; pulls `react-native-blob-util`. Fallback: `expo-document-viewer` (PDFKit/androidx.pdf, search+outline, but pre-alpha/tiny) or WebView (Android can't render PDF — last resort). Decide in Phase 0 spike. |
| Text/code/json/log/md/csv | Read via `expo-file-system` through `v.call`/shim (capped, e.g. first 512 KB), monospace scroll view, line numbers, `.md` lite-render (headers/bold/code) | `v.call` | CSV also gets a simple table view. Sets `selectable: true` for copy. |
| HTML / any URL | `@expo/dom-webview` via `v.native` (guide-blessed name `ExpoDomWebViewModule`) | `v.native` | Local `.html` files: serve via `file://` where platform allows, else fallback-open. |
| Office docx/xlsx/pptx, RTF | **"Open with…" fallback** (system viewer via share/intent) in MVP | `v.call` shim (`expo-sharing`) | No faithful free native renderer; `expo-document-viewer` converts docx/xlsx → paged PDF on-device — Phase 2 candidate after spike. No Office-online-viewer (privacy/offline). |
| Archives zip/tar, unknown/binary | Fallback card (+ Phase 2: JSZip list-contents via shim) | `v.call` shim | Never crash on weird files; show size/MIME + open/share. |

Classification is pure Blood: extension + MIME (from the picker asset)
→ `Kind` enum; unknown ⇒ fallback. Pure = unit-testable without a phone.

## 4. Libraries to install (Expo SDK 58-aligned)

Install with `npx expo install …` so versions match SDK 58 exactly.
Current registry latests already align:

| Package | Version* | Why |
|---|---|---|
| `expo-document-picker` | ~58.0.5 | System picker, `*/*`, multiple, `copyToCacheDirectory: true` (turns Android `content://` into a readable file). No broad storage permission needed. |
| `expo-image-picker` | ~58.0.10 | Photo library + camera capture entry points. |
| `expo-video` | ~58.0.14 | Native video view + player object for `v.native`. |
| `expo-audio` | ~58.0.12 | Audio playback (fallback: `expo-av` 16.x). |
| `react-native-pdf` + `react-native-blob-util` | 7.0.5 / ≥0.13.7 | PDF renderer (pending spike, §3). |
| `@expo/dom-webview` | ~58.0.2 | URL/HTML viewer, per Blood Native guide table. |
| `expo-sharing` | ~58.0.25 | "Open with…/Share" for fallback types. |
| `expo-clipboard` | ~58.0.4 | Makes `cmds.copy_text` work (host warns without it). |
| `expo-file-system` | already ~58.0.18 | File size/text reads; may move to new `File`/`Paths` API in spike. |
| Phase 2 maybe: `expo-media-library`, `expo-share-intent`, `jszip` (JS shim only) | — | Device gallery, share-in entry, archive listing. |

\* Exact pins resolved by `expo install` at implementation time.

**JS shim (`index.js`):** Blood calls modules by name
(`v.call(key, "ModuleName", "method", "[]")`). Expo *function* libraries
(document-picker, sharing…) are awkward to call raw, so — as the guide
recommends — add a thin shim: `services.add('files', { pick, text, share,
open, info })` normalising results to plain JSON Blood can decode, with
lazy `require` inside functions so the browser preview still runs.
`package.json#main` then points at `index.js`, which imports
`blood-native/entry`. Verify hot-reload + `npm run web` in the spike.

**Build implication (important):** new *native* modules are not in
Expo Go. After installing, the app needs a development/own build
(`npx expo run:android` / `run:ios`, or EAS). `npm start` + Expo Go
remains fine for Blood-only UI iterations. `app.json` gains the new
plugins (document-picker, image-picker, video…) and permission strings
(camera/photos usage descriptions *only* if those entry points ship).

## 5. Architecture (Blood, per `AGENTS.md` rules)

Files in `src/` share namespace `app`; split by concern, keep
`draw` pure, declare all async work in `draw` guarded by state:

```
src/main.blood        State, Msg, on, draw (+ init/load recents)
src/model.blood       FileKind, FileItem {name, uri, mime, size, kind, opened_at}
                      classify(), fmt_size(), search/filter/sort (pure, tested)
src/theme.blood       colours, shared Style consts, category accents
src/home.blood        hero, search field, chips, recents list/grid (v.list/v.feed)
src/viewer.blood      viewer screen chrome + per-kind bodies (image/video/…)
src/fallback.blood    unsupported-type card (open/share actions)
index.js              services.add('files', …) shim (picker/fs/sharing/audio)
```

State sketch: `place` (tab/screen), `files: Vec<FileItem>` (recents,
persisted via `cmds.save("recents", std.json.encode(..))` +
`v.load` on start), `query`, `filter`, `open: ?FileItem`, viewer flags
(`zoom_cover`, `playing`, `pdf_page/pdf_pages`, `text_body`, `busy`,
`error`). `Msg` mirrors every user/system event incl. picker/audio/
pdf replies. Lists use stable per-file keys (`"${file.id}"`), rows
virtualised with `v.list` (fixed height) / `v.feed` (variable).

**Tests** (Blood `native.Test`, no phone): classification table,
search/filter/sort, picker-reply → recents + open viewer, image
zoom toggle, video `view_event` play state, PDF load → page label,
text viewer shows capped body, fallback for `.docx`/`.zip`, dark mode.
Mock module replies with `t.reply("files", 200, json)`.

## 6. Roadmap

- **Phase 0 — Spike (½ day):** `npm ci && npm test` baseline; `expo
  install` the §4 set; dev-build Android (+ iOS if available); prove
  each bridge in a throwaway screen: picker → uri, `ExpoVideo` view +
  player, `RNPDFPdfView` props/source, dom-webview, audio shim,
  `index.js` entry + web preview still boots. **PDF go/no-go here.**
- **Phase 1 — MVP:** Library home + recents/search/filter, picker +
  photos + camera entry, viewers for image/video/audio/PDF/text,
  URL sheet, fallback open/share, dark mode, tests green,
  `blood check` clean. Rename app (name/slug/scheme/ids) + tab icons.
- **Phase 2 — Depth:** media-library browse, share-intent/deep-link
  entry, PDF search/outline (if `expo-document-viewer` wins spike),
  docx/xlsx conversion, zip listing, image pinch-zoom, text find,
  iPad two-pane layout (`v.env` size).
- **Phase 3 — Ship:** release builds (`expo run:* --release`/EAS),
  store icons/splash, README rewrite, privacy note (on-device only).

Web preview (`npm run web`): native views show placeholder boxes, so
web gets image/text/URL-lite behaviour by design; native is the target.

## 7. Risks & open decisions

- Blood Native is early-alpha (0.2.2, Dec 2026); pin to npm 0.2.2 API
  verified in its `blood/native/*.blood` sources, not git-main docs.
- `react-native-pdf` on SDK 58/New Architecture must be proven in the
  spike; `expo-document-viewer` is the documented fallback.
- Office/zip perfection is out of MVP scope by design (open-with).
- Large files: cap text reads, never block `draw`; lists virtualised.

**Decisions wanted before Phase 0:** (1) MVP scope as above, or trim/
extend? (2) PDF: try `react-native-pdf` first (recommended) or go
straight to `expo-document-viewer`? (3) Priority: Android-only first,
or iOS+Android parity from day one?
