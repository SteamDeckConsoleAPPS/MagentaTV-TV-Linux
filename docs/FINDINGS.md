# Findings, limits and next action

The retained original `magenta-tv-original.ipk` is 16,674,734 bytes and has SHA256 `c02855ffa63bbc19bee1e16b7425a98b0983b46cb9c891b7c5207bce780e3877`. A fresh bounded inventory reproduced the earlier source-bound audit.

Substantial packaged TV frontend with named screens for activation, home, search, guide and settings. The executable HTML/JavaScript bodies are protected, so filenames are not proof of working routes or playback.

## Method and coverage

REA's archive route rejected the IPK/ar format in the retained exact-artifact attempt. That failed response is recorded as a limitation, not presented as a successful application graph. A standard-library ar/gzip/tar parser inventories regular files, checks traversal paths and identifies NCG/ELF headers without execution. Three synthetic tests check metadata selection, traversal rejection and refusal to extract a protected member.

No native ELF was observed at this package layer, so Ghidra decompilation is not applicable to these observed web files. Protected source bodies remain opaque in this checkpoint. Framework names and UI filenames indicate structure; they do not prove executable behavior.

## Not established

- Original entry logic, complete route behavior or hosted frontend origin.
- Required platform APIs, login or account persistence.
- Playback authorization, CDM support, codec/output quality or Steam Deck compatibility.

## Next bounded step

Review an owner-authorized plaintext entry/frontend artifact. Record its origin and hash, inspect only the required platform calls, then design a small Linux host and validate its welcome screen. Login and protected playback require separate, explicit results. No credentials, protected app code or package should be committed to this repository.
