# MagentaTV / COSMOTE TV for Linux

The original MagentaTV / COSMOTE TV television interface in an independent Linux app for Steam Machine, Steam Deck and other Linux handheld gaming consoles.

**Working Linux playback.** Normal QR account linking, profile selection, catalogue navigation and live television have been confirmed with picture and sound in the development integration. The standalone AppImage now bundles the television frontend and Linux playback runtime; validation of the final package remains separate.

[Ελληνικά](README.el.md) · [All apps](https://github.com/SteamDeckConsoleAPPS) · [Releases](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases) · [Components and notices](packaging/NOTICE.md)

<!-- release-status:start -->
**AppImage:** [Download 0.1.0-preview.2](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases/tag/v0.1.0-preview.2) · [Linux x86_64 AppImage](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases/download/v0.1.0-preview.2/MagentaTV-TV-Linux-0.1.0-preview.2-x86_64.AppImage). The TV frontend and Linux runtime are included; no television import is required. The release includes build information, material manifests, component sources/notices and SHA-256 checksums.
<!-- release-status:end -->

**QR fix:** Preview.2 corrects the empty QR-code area in Preview.1. Open the new AppImage directly; existing application data is preserved and no account reset is needed. Physical Steam Deck verification of the corrected package is pending.

## Features

- Original television screens, catalogue and normal provider-controlled sign-in.
- Bundled generic frontend, anonymous configuration and native Linux playback runtime: no television or manual frontend import is needed.
- Official playback-component preparation on first launch, with one automatic process restart when required.
- Dedicated private application profile; sign in with your own account. No browser session, television identity or account data is imported.
- Preserved working auth, player and concurrency/session adapters, including normal playback-session cleanup on exit.
- Resizable window, proportional TV layout, F11 fullscreen and automatic fullscreen in Steam Gaming Mode.
- Controller input bridge for standard gamepads, alongside the provider interface’s keyboard and mouse controls.
- Chromium sandbox, context isolation, bounded diagnostics and normal TLS verification.

## Screenshots

<table>
<tr><td width="50%"><img src="docs/screenshots/magenta-tv-welcome.png" alt="Original MagentaTV television welcome screen." width="480" /><br />Original television welcome screen.</td><td width="50%"><img src="docs/screenshots/magenta-tv-login-empty.png" alt="Original Telekom ID sign-in view with empty fields." width="480" /><br />Telekom ID sign-in with empty fields.</td></tr>
</table>

These retained captures show the welcome and sign-in views. They do not depict the later confirmed live-playback session.

## Run on Steam Deck / Linux

The package targets **Linux x86_64** and includes its TV interface and Linux runtime. On first launch, an internet connection is needed to prepare the official playback component. The component is downloaded into private application storage; it is not embedded in the release. A valid MagentaTV / COSMOTE TV account and access to the selected content are required.

1. Download `MagentaTV-TV-Linux-0.1.0-preview.2-x86_64.AppImage` and compare its SHA-256 with the accompanying checksum file.
2. In Desktop Mode, make the file executable in Properties → Permissions, then open it.
3. Allow first-run component preparation to finish. The app may restart once automatically.
4. Use the normal sign-in screen, approve its QR/device code on your own device, and choose your profile.
5. Add the AppImage to Steam as a non-Steam game. Keep compatibility tools disabled: this app runs **without Proton or Wine**.

If FUSE is unavailable, launch through the extraction fallback:

```sh
./MagentaTV-TV-Linux-0.1.0-preview.2-x86_64.AppImage --appimage-extract-and-run
```

[Steam Deck setup and troubleshooting](packaging/STEAM-DECK.md). The Chromium sandbox remains enabled; the package does not change system sandbox settings.

## Controls

| Input | Action |
| --- | --- |
| D-pad / left stick | Move through the TV interface |
| A / Enter | Select |
| B | Back |
| F11 | Toggle fullscreen |
| Mouse / trackpad | Use the original interface’s pointer controls |

Direct physical Steam Deck input and touch coverage still need device testing. A Steam Input keyboard layout is an alternative when a controller is not exposed as a standard gamepad.

## Validation and limits

The development integration has confirmed normal sign-in, profile selection and live video with sound. The public host preserves the working v3 auth/player modules and bundles hash-verified frontend resources. The exact mounted AppImage reached the original Welcome screen with a fresh profile in an isolated graphical test using an existing administrator-owned sandbox helper. The QR fix also passed request-routing regression tests against the actual extracted package preload. A separate fresh-profile graphical check of the reviewed build confirmed a visible QR canvas and successful initialization. Account linking and live playback in the corrected final package still require user testing.

The default launcher uses Chromium’s namespace sandbox. That default path and physical Steam Deck use still need validation; the app never retries with the sandbox disabled. The optional helper is not installed or modified by the app.

Physical Steam Deck operation, complete channel/VOD coverage, long sessions and 4K remain unverified for this package. The service retains control of subscriptions, device limits and media licenses.

[Findings and retained checkpoints](docs/FINDINGS.md) · [Evidence manifest](research/manifest.json)

<details>
<summary>Source development</summary>

The repository contains the owned Linux host, compatibility adapters, tests and packaging instructions. Generic provider material archives are separate release assets and are also staged inside the AppImage. The manifest in `src/provider-materials.json` pins every included frontend/configuration file; the builder accepts only the matching archives.

```sh
npm test
npm run build:appimage
```

Building requires the pinned runtime/tooling and the two matching generic material archives documented by the packaging scripts. Keep account profiles, cookies, pairing data, television provisioning, CDM files and raw diagnostics out of Git and release artifacts.

</details>

## License and credits

Owned Linux host, tools and documentation: [MIT](LICENSE), SteamDeckConsoleAPPS contributors. The bundled generic provider frontend, branding, fonts and third-party libraries retain their original copyright and license notices; the host’s MIT license does not apply to them. See [component and vendor notices](packaging/NOTICE.md).

MagentaTV / COSMOTE TV, its interface, service and content belong to their respective owners. This independent project is unaffiliated with the provider. No account data, television provisioning, CDM binary or protected media is distributed.
