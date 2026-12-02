# MagentaTV / COSMOTE TV for Linux

Source-bound interoperability research for a future Linux / Steam Deck TV-style application. This repository is a **research checkpoint**, not a working player or an installer.

[Ελληνικά](README.el.md) · [Findings and next step](docs/FINDINGS.md) · [Machine-readable manifest](research/manifest.json)

## Confirmed artifact

| Property | Retained package |
| --- | --- |
| Application version | 1.35.5 |
| Declared application type | web |
| Regular files | 267 |
| Files marked with NCG protection | 125 |
| Native ELF files observed in outer package | 0 |

Substantial packaged TV frontend with named screens for activation, home, search, guide and settings. The executable HTML/JavaScript bodies are protected, so filenames are not proof of working routes or playback.

## Reproduce the offline inventory

Requires Python 3; no third-party packages are needed. Supply your own original IPK. The scripts do not download packages, contact a TV, execute app code or decrypt protected members.

```sh
python3 -m unittest discover -s tools -p 'test_*.py'
python3 tools/inspect_ipk.py /path/to/your-original.ipk --output build/research
```

Only selected app metadata, file inventory and hashes are produced. Raw research stays under the ignored `build/` directory. The repository includes our scripts, findings and hashes; it contains no proprietary app source, package, account data or keys.

## Status

UI loading, account sign-in, video playback, DRM compatibility and real Steam Deck behavior have **not** been established. The next step is a bounded review of an authorized plaintext entry artifact, followed by mapping the actual platform and player requirements. See the manifest for version and tooling limitations.

Our analysis scripts and documentation use the [MIT license](LICENSE). MagentaTV / COSMOTE TV and its service belong to their respective rightsholders. This is an independent project.
