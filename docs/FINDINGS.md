# Implementation and verified progress

The earlier UI-only checkpoint has been superseded by working Linux playback. The original provider frontend is version 1.35.5. Its owned integration code is published in `research/interactive-host-v3`; provider resources remain private inputs.

## Current runtime evidence

The user confirmed actual picture and sound. Retained private measurements showed a playing 1920 × 1080 video, readyState 4, media error 0 and increasing decoded-frame counts. Five controlled channel changes succeeded after the bounded-cache correction. Native resizing and F11 fullscreen preserve the session while updating the TV layout scale.

These observations establish the tested Linux desktop path. They do not establish all channels/titles, 4K, Steam Deck hardware, fresh-machine installation or stable release readiness. [STATUS.json](../research/STATUS.json) contains the public summary; raw diagnostics and account state are deliberately absent.

## Included implementation

The v3 directory includes the complete owned relative-import closure:

- An isolated Electron host, original-resource routing and Linux-unavailable TV-service bridge.
- Authentication policy, native session fetch, QR redirect handling, profile continuation and bounded error-shape reporting.
- Source-hash-bound Linux HTML5/Shaka selection. Original bundles stay unchanged on disk; the owned adapter changes the served view for genuine Linux codec support.
- Native Widevine component lifecycle, byte-preserving challenge/license transport, MPD/SMIL delivery and source-discovered route authority.
- Bounded caches separated by resource role, preventing metadata/selector churn from exhausting future channel changes.
- Exact concurrency tuple handling, update confirmation and bounded close-time release.
- Private installation identity, profile exclusion checks, supervisor restart limits and responsive window scaling.

The frontend's normal user actions and provider-returned relations determine account and playback requests. Successful HTTP status alone is not treated as confirmed lock release or media readiness.

## Publication adaptations

Only the separate publication copy was changed. The live working installation and its profile were left untouched.

Personal runtime/profile paths were replaced by owner-only local configuration. Three private bootstrap bodies are supplied locally and pinned during preparation instead of embedding one installation's captured responses. The publication adds a scoped anonymous metadata acquisition tool and a preparation tool. Runtime executable/helper hashes remain pinned. Original account, native EME and playback transport behavior is retained.

The portable launcher has not been live-tested from a fresh machine. Resource acquisition is not complete: an authorized plaintext frontend export is required, and the protected IPK alone cannot be used directly. [SETUP.md](SETUP.md) documents this prerequisite and the native runtime restrictions explicitly.

## Tests and source integrity

The offline suite exercises authentication routes and redirects, unchanged request/response bodies, profile selection, private IDs, bounded caches, playback authority, concurrency, native component restart rules, safe observers, close release and window scaling. The archive tool tests traversal handling and refusal to extract NCG-marked members.

The provider-source integration test is opt-in through `MAGENTA_FRONTEND_DIR`; it verifies exact pinned resource hashes and confirms that adaptation leaves the original files unchanged. Without those private inputs that test is reported as skipped.

[OWN-SOURCE-SNAPSHOT.json](../research/OWN-SOURCE-SNAPSHOT.json) records the source hashes of the owned working baseline. [PUBLICATION-CHANGES.md](PUBLICATION-CHANGES.md) lists the staged portability changes. No provider bundle, decrypted application export, CDM, runtime binary, TV identity, account credential, profile or raw runtime receipt is included.

## Historical package inventory

The inspected IPK was 16,674,734 bytes, SHA-256 `c02855ffa63bbc19bee1e16b7425a98b0983b46cb9c891b7c5207bce780e3877`: 267 regular members, 125 NCG-marked members and no native ELF at the outer package layer. Application-file protection is distinct from media DRM. The included inventory tool does not decrypt protected members.
