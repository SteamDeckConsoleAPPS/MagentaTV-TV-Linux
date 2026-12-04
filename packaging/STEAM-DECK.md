# Steam Deck preview test

This Linux x86_64 preview bundles its playback runtime. It does not need Wine
or Proton. Physical Steam Deck operation remains unverified until tested.

1. Download `MagentaTV-TV-Linux-0.1.0-preview.2-x86_64.AppImage` from this
   repository's GitHub Releases. Compare its SHA-256 with the accompanying
   `-SHA256SUMS` file.
2. In Desktop Mode, make the downloaded file executable in Properties →
   Permissions, or run `chmod +x` on the exact downloaded filename.
3. Open it once in Desktop Mode. First launch needs an internet connection to
   prepare the real playback component and may restart once automatically.
4. Choose the normal MagentaTV sign-in option, approve its QR/device code on your
   own device, and select your profile. No account session is bundled.
5. Add the AppImage to Steam as a non-Steam game. Leave compatibility tools
   disabled: this is a native Linux executable. Gaming Mode requests fullscreen
   automatically; F11 toggles it in Desktop Mode.

For an initial controller test, select a Steam Input layout that sends arrow
keys, Enter and Escape. Direct gamepad behavior is not yet verified. Touch and
trackpad behavior also need device testing.

If the file does not open, run from Konsole with the actual download path:

```sh
APPIMAGE_EXTRACT_AND_RUN=1 "$HOME/Downloads/MagentaTV-TV-Linux-0.1.0-preview.2-x86_64.AppImage" --check
```

A successful check confirms host files only. To try the graphical application
without FUSE, remove `--check` from that command. Review the private startup log
under `~/.local/state/magentatv-tv-linux/startup.log` (or `$XDG_STATE_HOME`). Share
only the short failure code after reviewing the log for private information.

The Chromium sandbox stays required. A sandbox error needs a compatible Linux
session or an administrator-installed helper; the app never silently disables
the sandbox. No system configuration is modified by this preview.

Please report Desktop/Gaming Mode, exact failure code, whether QR linking
completes, selected content type (live or on demand), and picture/sound results.
Do not post account credentials, pairing codes, cookies or raw DRM diagnostics.

## Empty QR area in Preview.1

Use Preview.2 or newer. Preview.1 sent QR initialization and polling through the playback transport instead of the existing authentication transport. Preview.2 corrects that adapter ordering. Open the new AppImage directly; do not delete the application profile as a workaround. Keep Proton/Wine compatibility disabled.

The corrected preload passed the actual packaged-source routing regression tests, and an isolated fresh-profile graphical check showed a visible QR canvas. Physical Steam Deck account linking and playback still need user verification.
