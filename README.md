# MagentaTV / COSMOTE TV for Linux

The original MagentaTV / COSMOTE TV television experience in a Linux interoperability host.

**Working Linux playback.** QR account linking, profile selection, catalogue navigation and live television have been tested with picture and sound. The working local integration is preserved while autonomous AppImage packaging is completed.

[Ελληνικά](README.el.md) · [All apps](https://github.com/SteamDeckConsoleAPPS) · [Releases](https://github.com/SteamDeckConsoleAPPS/MagentaTV-TV-Linux/releases)

<!-- release-status:start -->
**AppImage: autonomous packaging in progress.** Local playback works. The standalone package is being assembled with the required television frontend; a verified downloadable image will be linked here after publication.
<!-- release-status:end -->

## Features

- Original television frontend and provider-controlled account linking.
- Normal profile selection, signed-in catalogue and live television in the checked development integration.
- Owned compatibility adapters for unavailable TV services and player/session transport.
- Linux window/fullscreen work kept separate from the provider’s interface.
- No distributed account, copied television identity or media-license material.

## Screenshots

<table>
<tr><td width="50%"><img src="docs/screenshots/magenta-tv-welcome.png" alt="Original MagentaTV welcome — earlier UI capture." width="480" /><br />Original MagentaTV welcome — earlier UI capture.</td><td width="50%"><img src="docs/screenshots/magenta-tv-login-empty.png" alt="Original Telekom ID sign-in view with empty fields." width="480" /><br />Original Telekom ID sign-in view with empty fields.</td></tr>
</table>

## Try on Steam Deck / Linux

An autonomous AppImage is not available yet. The local working integration needs provider frontend resources whose public acquisition or distribution route remains unresolved. The planned package will include automatic setup; no manual frontend import is proposed. When a package is published, add it to Steam as a native Linux non-Steam game, **without Proton**, and sign in through the provider’s interface.

If FUSE is unavailable, `--appimage-extract-and-run` is the fallback for supporting AppImages. Keep sandboxing enabled. Each app, build and handheld needs its own physical-device test; a development-PC playback result is a separate milestone.

## Controls

Use the original interface with keyboard/mouse. Controller mappings and physical handheld input need validation with the final portable host.

## Validation and limits

These screenshots document the earlier welcome/sign-in checkpoint; they do not show the later working playback session. Live playback and channel switching were investigated in the local integration. The complete channel/VOD catalogue, long sessions and physical handheld operation still need repeatable coverage. Autonomous packaging remains pending a suitable licensed distribution or official public acquisition route for the required frontend resources.

[Findings and retained checkpoints](docs/FINDINGS.md) · [Evidence manifest](research/manifest.json)

<details>
<summary>Source development</summary>

The repository retains owned adapters, inspection tools and tests. The working development host and distributable acquisition flow must be treated separately.

```sh
node --test test/*.test.cjs
python3 -m unittest discover -s tools -p 'test_*.py'
```

Do not commit original television packages, recovered provider code, application credentials, account state or raw diagnostics.

</details>

## License and credits

Owned host, tools and documentation: [MIT](LICENSE), SteamDeckConsoleAPPS contributors. MagentaTV / COSMOTE TV for Linux, its interface, service and content belong to their respective owners. This independent project is unaffiliated with the provider. Original packages, proprietary frontend resources, account data and DRM material are not distributed.
