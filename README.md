# MagentaTV / COSMOTE TV for Linux

Interoperability work toward a TV-style Linux and Steam Deck application. The original MagentaTV welcome and Telekom ID sign-in form now render in a sandboxed Linux research host. This repository is a **UI checkpoint**, not an installer or a working video player.

[Ελληνικά](README.el.md) · [Evidence and next steps](docs/FINDINGS.md) · [Manifest](research/manifest.json)

![Original MagentaTV welcome rendered on Linux](assets/screenshots/welcome-linux.png)

## Verified progress

- The unchanged original frontend reaches its welcome screen, including the language, Telekom ID, activation and information controls.
- One normal Enter action on **Login with Telekom ID** opens the original sign-in view with empty email/password fields and a QR-login option.
- The host keeps Chromium sandboxing, context isolation and web security enabled. Native TV services return explicit unavailable results; no TV device identity or security capability is invented.
- Three genuine anonymous configuration responses unblock startup through a narrowly scoped metadata transport. Their bodies are unchanged.

The form was viewed without entering or submitting credentials. Account authorization, QR pairing, signed-in catalogs, video playback, media DRM and physical Steam Deck controls remain unverified.

## Included code

The repository contains our offline IPK inventory tool, a tested exact-route metadata transport policy, documentation and the safe welcome screenshot. Original packages, recovered provider HTML/JavaScript, configuration responses, app credentials and browser profiles are excluded. The transport policy is not a standalone launcher and makes no network requests itself.

Run the checks with Python 3 and a current Node.js release:

```sh
python3 -m unittest discover -s tools -p 'test_*.py'
node --test test/*.test.cjs
python3 tools/inspect_ipk.py /path/to/your-original.ipk --output build/research
```

The inspected package is version **1.35.5**: 267 regular members, 125 with NCG application-file protection and no native ELF at the package layer. Application-file protection is separate from the DRM used for video.

## Next milestones

1. Integrate the narrow transport into a distributable host using an authorized source of original frontend resources.
2. Verify user-controlled sign-in, session persistence, remote navigation and signed-in menus.
3. Implement and test the actual Linux player/DRM contract before making playback or quality claims.

Our code and documentation use the [MIT license](LICENSE). MagentaTV / COSMOTE TV and the service belong to their respective rightsholders. This is an independent project.

<!-- screenshots:start -->

## Screenshots

<table>
<tr><td width="50%"><img src="docs/screenshots/magenta-tv-welcome.png" alt="Original MagentaTV welcome screen." width="480" /><br />Original MagentaTV welcome screen.</td><td width="50%"><img src="docs/screenshots/magenta-tv-login-empty.png" alt="Original Telekom ID sign-in form with empty fields; no QR code is displayed." width="480" /><br />Original Telekom ID sign-in form with empty fields; no QR code is displayed.</td></tr>
</table>

<!-- screenshots:end -->

