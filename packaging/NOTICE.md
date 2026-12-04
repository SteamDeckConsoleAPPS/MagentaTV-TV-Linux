# MagentaTV for Linux preview — components and notices

The project's owned Linux host, compatibility adapters and packaging code use
its MIT license. That license does not apply to the bundled provider frontend,
branding, fonts, third-party libraries or service content.

## Generic provider frontend

This preview contains the generic static MagentaTV / COSMOTE TV frontend from
LG application gr.cosmote.cosmotetv, version 1.35.5, and three anonymous public
service-configuration responses required by the working integration. The 255
frontend files are staged byte-for-byte from the audited source set. Existing
copyright and license notices inside those files are retained unchanged.

The frontend contains proprietary and third-party material, including Samsung
CAPH and NexGuard/Nagravision notices. Their presence does not grant an MIT
license or a new redistribution license. Bootstrap icons, artwork and fonts
remain the property of their respective rightsholders. The source manifest
records the exact file hashes and original-package provenance. The two generic
material archives accompany the AppImage as separate release files; their
contents are also embedded so no manual asset import is required.

No original IPK, NCG keys, account profile, browser cache, cookies, pairing data,
user access token, television device identity or television provisioning is
included. Each receiving device signs in normally with its own account. The
service continues to control content access, device limits and media licenses.

## Playback runtime

The AppImage contains Electron for Content Security (ECS) 44.10.1+wvcus. Its
runtime executable and FFmpeg are unmodified. It omits only chrome-sandbox:
setuid does not work on a normal AppImage mount. Chromium's namespace sandbox
remains enabled. No system sandbox configuration is changed, and failure never
retries with --no-sandbox. An explicitly selected existing administrator-owned
helper is validated; its availability and compatibility remain host-dependent.

Widevine is not embedded. The official runtime Component Updater prepares the
playback component in the application's private profile. One genuine process
restart may be required.

ECS/Electron's MIT license and Chromium third-party notices remain at
opt/electron/LICENSE and opt/electron/LICENSES.chromium.html. The AppImage
runtime source and its pinned libfuse/squashfuse sources accompany the binary
in -runtime-sources.tar.xz. Source URLs and checksums are recorded in
tooling.json.

ECS source/build information:
https://github.com/castlabs/electron-releases/tree/v44.10.1%2Bwvcus
Electron upstream: https://github.com/electron/electron

## Scope

The host supplies graphics drivers, GTK3, NSS/NSPR, GBM, X11/Wayland, audio and
D-Bus libraries. This package does not replace glibc, Mesa, libstdc++ or system
graphics libraries. Linux account linking and live playback were tested in the
working development integration. Packaged playback, physical Steam Deck use,
complete channel/VOD coverage and 4K require separate verification.

--check validates packaged host and generic frontend resources without opening
a window, creating an account profile or contacting the service. It is not a
playback test. Use --appimage-extract-and-run if FUSE is unavailable. Startup
failures are written privately below the XDG state directory.
