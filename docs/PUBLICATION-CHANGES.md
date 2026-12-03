# Publication copy changes

The live working installation was not modified for publication.

- `research/interactive-host-v3` contains the complete owned working v3 host and its own module closure.
- The supervisor and profile guard resolve configured user paths rather than one developer's filesystem. Diagnostics are stored under the private state directory.
- `local-config.cjs` and `tools/prepare-local.cjs` supply owner-only paths and local bootstrap hashes. Existing configuration is never overwritten.
- `tools/fetch-public-bootstrap.cjs` obtains only the three source-defined anonymous metadata documents. No service key or captured response is bundled.
- `main.cjs` reads those configured private inputs and uses the same original-resource, authentication and playback adapters.
- Tests use portable synthetic paths. Historical auth/metadata tests were carried forward and their preload fixture isolates that layer from the separately tested playback/EME layers.
- The source-resource integration test uses `MAGENTA_FRONTEND_DIR`; it skips explicitly without external provider resources.
- English/Greek READMEs and current evidence summaries replace the obsolete UI-only status.

The playback, auth, concurrency, native component, window layout and request-policy modules remain the tested owned implementation. The new portable launch/bootstrap arrangement still requires a fresh live acceptance test.
