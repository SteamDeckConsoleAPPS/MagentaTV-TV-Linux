# Local research setup

This publication contains the working host's owned source code, not the provider application or a packaged runtime. The portable launcher and bootstrap tools are new publication adaptations. Their offline checks pass; a fresh installation has not yet been accepted through a live playback test.

## 1. Supply an authorized frontend export

Use the complete plaintext frontend from your own authorized MagentaTV/COSMOTE TV installation, version **1.35.5**. Keep it outside this repository. It must include `index.html`, `app/js`, libraries, fonts, images and the original Shaka resources.

The original IPK alone is not sufficient: the inspected package contains NCG-protected application files. The included inventory tool deliberately refuses to extract protected members. This repository does not provide the TV-side resource recovery process, proprietary native TV components, provisioning material or a replacement for authorization. Obtaining the authorized plaintext export remains a manual prerequisite.

```sh
python3 tools/inspect_ipk.py /absolute/path/to/your-original.ipk --output /absolute/private/inventory
```

The player adapter accepts only these exact original source hashes:

| Resource | SHA-256 |
| --- | --- |
| `app/js/angular.all.min.js` | `32415905a7c8fe35bef76b6c6f620d8171680310d0ada786b4984f7dd2872ec2` |
| `app/js/components.all.min.js` | `268b5a7244315f82ec66d608328beb3f16d6d23aa84eb97e515a314913733a7a` |
| `app/js/libraries.all.min.js` | `4fca43e967ad5ae323be2e29c868d74696ab59c20afac073cc425f39f89f91ed` |

Other versions fail explicitly rather than receiving guessed changes.

## 2. Obtain fresh anonymous bootstrap metadata

Save the application API key from your authorized frontend into a private UTF-8 file outside this checkout, with owner-only permissions. Do not put an account password or account token in that file. No application key is bundled in this repository.

```sh
chmod 600 /absolute/private/app-api-key.txt
node tools/fetch-public-bootstrap.cjs \
  --api-key-file /absolute/private/app-api-key.txt \
  --output /absolute/private/magenta-bootstrap
```

The tool performs only the source-defined anonymous root, terminal-parameters and startup-discovery GETs. It follows at most two eligible same-provider discovery redirects. It preserves a Linux User-Agent and the original `SmartTVWebOS` software frontend compatibility alias. That alias is not a TV hardware ID or media-security assertion. It performs no account login or playback request.

Three private files are produced: `source-software-profile-response.bin`, `terminalParameters-response.bin` and `auth-discovery-response.bin`. The file names are historical; their contents are JSON. Do not publish these documents: anonymous discovery can still contain opaque context values.

Acquisition has synthetic route/redirect tests. Repeat the service's normal bootstrap rather than copying somebody else's saved documents. A service change can require updating the scoped bootstrap tool.

## 3. Supply the verified native runtime

The working implementation used [castLabs Electron 44.10.1+wvcus for Linux x64](https://github.com/castlabs/electron-releases/releases/tag/v44.10.1%2Bwvcus). Obtain it from the official release, retain its licenses and extract it outside this checkout. Stock Electron does not expose the component-provisioning API required by this host.

The launcher verifies the following baseline; it does not silently accept another runtime:

| Item | Required identity |
| --- | --- |
| `version` | `44.10.1+wvcus` |
| `electron` SHA-256 | `686b2967ee133d0de96729168a7bc2a15f45b0ea7ba63146c8484910799550f3` |
| `libffmpeg.so` SHA-256 | `646ce0836e5b1ac27c4bbf91d2e984856a538d814978696616461edb0f90876e` |
| Chromium sandbox helper SHA-256 | `8f93aa6b8dbf07073b2baedf2ae7b169515922bc097043de9dca27f6c7905704` |

The helper must be a regular, root-owned file with mode 4755, supplied through your system's verified Chromium/Chrome installation. The setup tool does not install it or change root permissions. Provisioning an equivalent portable sandbox arrangement is still a distribution task. Do not disable sandboxing as a substitute.

Native component installation is handled by the runtime. One new process is required after its first successful registration; the supervisor allows exactly one such restart. Widevine binaries and their licenses are not copied from another user's profile or committed here.

## 4. Prepare private local paths

```sh
node tools/prepare-local.cjs \
  --frontend /absolute/private/frontend \
  --metadata /absolute/private/magenta-bootstrap \
  --runtime /absolute/private/runtime/electron \
  --sandbox-helper /absolute/path/to/verified/chrome-sandbox
npm start
```

Preparation checks the frontend hashes, JSON input documents and private state directories. It writes owner-only configuration under `$XDG_CONFIG_HOME/magenta-tv-linux/local.json` (or `~/.config/magenta-tv-linux/local.json`). `MAGENTA_CONFIG` can point to an alternate private config file. Existing configuration is not overwritten.

The default private state is `$XDG_STATE_HOME/magenta-tv-linux` (or `~/.local/state/magenta-tv-linux`). `--state /absolute/private/state` selects another fresh location. Profiles, installation IDs, component markers and run diagnostics remain there, outside the checkout. Sign in normally in the application; existing authenticated profiles are not shipped or imported.

## Acceptance checks still required

After preparing a fresh machine, confirm login, profile selection, sustained picture/audio, channel switching, close/reopen, F11 and resizing. Then test physical Steam Deck input and Gaming Mode. The current source publication does not yet include a verified installer or AppImage.
