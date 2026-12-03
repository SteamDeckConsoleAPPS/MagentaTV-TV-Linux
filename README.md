# MagentaTV / COSMOTE TV for Linux

A TV-style MagentaTV client for Linux, with the original interface and a native Chromium HTML5/Widevine playback path. Built for a controller-oriented living-room experience and future Steam Deck testing.

[Ελληνικά](README.el.md) · [Setup](docs/SETUP.md) · [Implementation](docs/FINDINGS.md) · [Verified status](research/STATUS.json)

**Current milestone: real 1080p video and audio on Linux.** The working v3 host has completed five controlled channel changes and window/fullscreen checks. This repository now includes the actual owned host, authentication and playback transports, source adapters, launcher and tests.

| Capability | Current evidence |
| --- | --- |
| Original TV interface and sign-in | Verified on Linux |
| Signed-in catalog and profile selection | Verified on Linux |
| Live video and audio | User-confirmed; measured 1920 × 1080, readyState 4, media error 0 |
| Repeated channel changes | Five controlled successful transitions |
| Window resizing and F11 fullscreen | Verified; scaling updates without reloading the session |
| DRM path | Native Widevine; original challenges and license bytes remain unchanged |
| Steam Deck hardware | Not yet verified for this implementation |
| 4K, packaged AppImage or stable release | Not available at this checkpoint |

The screenshots already in [docs/screenshots](docs/screenshots) show earlier welcome/sign-in milestones. New playback screenshots will be added after a separate privacy review.

## What is included

- The complete owned v3 host in [research/interactive-host-v3](research/interactive-host-v3), with its relative dependency closure.
- Original-frontend integration adapters selected by exact source hashes. Provider bundles are never edited on disk.
- QR/Telekom ID transport, original profile selection and provider-scoped session cookies.
- Source-discovered playback routes, SMIL/MPD handling, native license transport and bounded delivery caches that continue learning during channel changes.
- Concurrency updates and bounded session release on close.
- A persistent private Linux software installation ID, isolated profile and one-process restart after native component registration.
- Portable local input preparation and anonymous bootstrap acquisition tools.
- Synthetic transport, security-boundary, native API lifecycle, layout and archive tests.

The published launch configuration is separate from the already-tested local installation. It contains no existing authenticated profile. A fresh setup using the portable launcher still needs its own live acceptance test.

## Run the checks

Node.js 20 or newer and Python 3 are sufficient for the offline suite; no service account or Electron installation is required:

```sh
npm test
npm run test:archive
```

One original-resource integration test is skipped when `MAGENTA_FRONTEND_DIR` is absent. With your authorized frontend export available:

```sh
MAGENTA_FRONTEND_DIR=/absolute/path/to/frontend npm test
```

## Run the research host

This is a source publication, not a one-click distribution. Follow [SETUP.md](docs/SETUP.md) to provide your own authorized frontend resources, obtain fresh anonymous bootstrap metadata and configure the pinned native runtime. Then launch with:

```sh
npm start
```

Use the arrow keys and Enter for TV navigation. F11 toggles fullscreen; Escape exits fullscreen. Sign in inside the application. An active subscription and service entitlement are required for subscription content.

## Scope and next work

The verified frontend is version **1.35.5**. Its local UI resources are pinned; replacing them with a newer provider build requires a new compatibility review. Service-fed catalogs can change independently.

Next milestones are reproducible frontend preparation, a fresh-install acceptance test, physical Steam Deck input and playback validation, then distributable packaging. The current results do not establish that every channel, on-demand title or hardware configuration works.

## Licensing and credits

Owned code and documentation are [MIT licensed](LICENSE). Original IPKs, provider HTML/JavaScript, DRM modules, runtime binaries, anonymous context documents, account data and browser profiles are not distributed here.

The integration uses [Electron](https://www.electronjs.org/), the [castLabs Electron distribution](https://github.com/castlabs/electron-releases) and the original frontend's Shaka player. Their respective software and licenses remain with their rightsholders. MagentaTV, COSMOTE TV and Telekom ID are trademarks of their respective owners. This is an independent interoperability project.
