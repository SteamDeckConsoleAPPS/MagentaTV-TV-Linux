# Original UI checkpoint

The retained IPK is version 1.35.5, 16,674,734 bytes, SHA256 `c02855ffa63bbc19bee1e16b7425a98b0983b46cb9c891b7c5207bce780e3877`. Its inventory contains 267 regular files, 125 NCG-marked members and no native ELF at the outer package layer. Authorized recovery of application UI files supplied a private, hash-verified frontend for subsequent inspection. None of those provider source files or recovery tools is included here.

## Observed behavior

The unchanged original HTML and local resources ran in stock Electron 44.8 on Linux, with Chromium sandboxing, context isolation and web security enabled. A logical 1920×1080 frontend was fitted into a 1280×720 window. The actual original welcome screen rendered, including its backdrop carousel and navigation controls. The published screenshot contains no account or pairing information.

One normal Enter action on the visible welcome Login control changed the original route from `welcomeScreen` to `cosmoteId`. Its original email and password fields were present and empty, with the original QR-login option visible. No credential entry, submission, QR action, account session or playback action was performed. Both bounded runs exited normally, with zero observed console errors and renderer failures. The process capture reports owned-group cleanup; its process observations remain sampled.

| Observation | Evidence |
| --- | --- |
| Original welcome, three anonymous metadata responses, zero video elements | `ev_d31b9b795a4255b922f3e8ab06b0f2693d27be26aae2674f3e99944d39377f8c` |
| One visible Login action, original empty sign-in form, zero video elements | `ev_43b712c3eebcc7b33b9c3d96b534388db0bd1030723887093b7535d8846699d4` |
| Focused index, Angular startup and webOS SDK static analysis | `ev_5857893c65d4d756364a6f8cf71c97ab8faf6d798f9df956d861fd19c9182a7a` |

The static graph covers selected files, not the complete application. Ghidra was not used to pretend that JavaScript or protected web files were native code.

## Startup and transport contract

The original SDK expects native Luna services. Our research bridge returns explicit service-unavailable errors. Unknown SDK version `0.0.0` and a Linux host label prevent an original missing-field exception without claiming successful device identification, network state or TV capabilities.

The original frontend also sends non-simple metadata requests whose browser OPTIONS preflight received HTTP 405. A bare host GET received HTTP 200 with a semantic `MissingDeviceAlias` error. That incomplete request was not equivalent to the original source request and did not prove a certificate or DRM requirement.

The complete source-defined root request contains an application API key, the literal test UDID, frontend model, language and client version. The webOS platform service returns the fixed **software frontend family** `SmartTVWebOS`, separately from its physical hardware model and identifier APIs. An equivalent request using a Linux software alias returned `InvalidDeviceAlias`; the original software family returned usable configuration. The request retained a Linux User-Agent and contained no copied TV ID, manufacturer certificate, account token or cookies. Software frontend compatibility selection must not be presented as TV hardware or media-security attestation.

Three normal anonymous responses were then supplied unchanged to the original frontend through exact local metadata routes: root configuration, terminal parameters and startup discovery. The startup service's ordinary 303 redirect led to an anonymous JSON response advertising login/register/guest entry points. No response was fabricated to bypass an authorization failure. Captured context values and response bodies remain private.

`src/public-metadata-transport.cjs` isolates the three exact source-defined metadata URLs and the observed same-provider startup redirect. It accepts runtime configuration, never bundles an app credential, makes no request itself, and rejects account/media paths, foreign origins, URL credentials, duplicate fields and unrelated query parameters. This policy alone is not a distributable host or an approved service integration.

## Validation and limits

- Five synthetic policy tests cover exact route matching, rejected account/media and credential-bearing URLs, fixed setup errors, truthful Linux request identity and bounded anonymous redirects.
- Three offline archive tests cover metadata selection, traversal rejection and protected-member extraction refusal.
- Runtime evidence proves the original welcome and the transition to the empty local sign-in view only. It does not prove account authorization, every menu, keyboard/gamepad input, a signed-in catalog, session persistence, media DRM, codecs, resolution or Steam Deck playback.

Next: integrate the owned transport and original-resource acquisition into a distributable host, then verify user-controlled authentication separately from player authorization. No account credentials or protected video were handled in this checkpoint.

## QR transport regression — Preview.2

The first standalone AppImage routed the original QR initialization and polling GETs through the later playback adapter. This hid their original URLs from the existing authentication adapter. Preview.2 defers those exact reads to authentication without widening unrelated account or media authority.

The local Preview.1 AppImage SHA-256 matched the published release digest. Running the composed routing tests against its extracted preload reproduced the wrong playback route. The same tests passed against the actual extracted Preview.2 preload. The host and packaging suite reported 74 passed, one skipped and zero failed. A separate graphical run of the reviewed build with an isolated fresh profile showed a visible 300-pixel QR canvas and an HTTP 200 initialization response. No account login was attempted in that check.

This distinguishes a verified rendering/transport correction from physical Steam Deck sign-in and playback, which remain pending user confirmation. Existing account data does not need to be removed.
