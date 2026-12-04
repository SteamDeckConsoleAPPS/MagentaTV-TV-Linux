#!/usr/bin/env python3
"""Stage only pinned, audited generic provider assets; never browser state."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
import shutil
import tarfile
import tempfile

MAX_TOTAL_BYTES = 64 * 1024 * 1024
MAX_FILES = 1024


def digest_file(filename):
    value = hashlib.sha256()
    with Path(filename).open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            value.update(chunk)
    return value.hexdigest()


def stage_archive(archive, specification, destination):
    archive, destination = Path(archive), Path(destination)
    if archive.is_symlink() or not archive.is_file():
        raise ValueError('PROVIDER_ARCHIVE_NOT_REGULAR')
    if digest_file(archive) != specification['sha256']:
        raise ValueError('PROVIDER_ARCHIVE_HASH_MISMATCH')
    files = specification['files']
    if not 0 < len(files) <= MAX_FILES:
        raise ValueError('PROVIDER_FILE_COUNT_INVALID')
    expected = {}
    for item in files:
        name = PurePosixPath(item['path'])
        if name.is_absolute() or '..' in name.parts or str(name) != item['path']:
            raise ValueError('PROVIDER_MANIFEST_PATH_INVALID')
        if item['path'] in expected or not isinstance(item['bytes'], int) or item['bytes'] < 0:
            raise ValueError('PROVIDER_MANIFEST_FILE_INVALID')
        expected[item['path']] = item
    total = sum(item['bytes'] for item in files)
    if total > MAX_TOTAL_BYTES or destination.exists() or destination.is_symlink():
        raise ValueError('PROVIDER_DESTINATION_OR_SIZE_INVALID')
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = Path(tempfile.mkdtemp(prefix='.provider-staging-', dir=destination.parent))
    seen = set()
    try:
        with tarfile.open(archive, mode='r:xz') as source:
            for member in source:
                name = PurePosixPath(member.name)
                if name.is_absolute() or '..' in name.parts:
                    raise ValueError('PROVIDER_ARCHIVE_UNSAFE_PATH')
                normalized = str(name)
                if member.isdir():
                    if normalized != '.' and not any(p.startswith(normalized + '/') for p in expected):
                        raise ValueError('PROVIDER_ARCHIVE_UNLISTED_DIRECTORY')
                    continue
                if not member.isfile() or member.issym() or member.islnk():
                    raise ValueError('PROVIDER_ARCHIVE_UNSAFE_TYPE')
                if normalized not in expected or normalized in seen:
                    raise ValueError('PROVIDER_ARCHIVE_UNLISTED_OR_DUPLICATE')
                item = expected[normalized]
                if member.size != item['bytes']:
                    raise ValueError('PROVIDER_FILE_SIZE_MISMATCH')
                content = source.extractfile(member).read(item['bytes'] + 1)
                if len(content) != item['bytes'] or hashlib.sha256(content).hexdigest() != item['sha256']:
                    raise ValueError('PROVIDER_FILE_HASH_MISMATCH')
                target = temporary / normalized
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(content)
                target.chmod(0o644)
                seen.add(normalized)
        if seen != set(expected):
            raise ValueError('PROVIDER_ARCHIVE_INCOMPLETE')
        for directory in [temporary, *(p for p in temporary.rglob('*') if p.is_dir())]:
            directory.chmod(0o755)
        temporary.rename(destination)
    finally:
        if temporary.exists():
            shutil.rmtree(temporary)
    return {'files': len(files), 'bytes': total, 'archiveSha256': specification['sha256']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', required=True)
    parser.add_argument('--frontend', required=True)
    parser.add_argument('--config', required=True)
    parser.add_argument('--destination', required=True)
    args = parser.parse_args()
    manifest = json.loads(Path(args.manifest).read_text())
    root = Path(args.destination)
    result = {
        'frontend': stage_archive(args.frontend, manifest['frontend'], root / 'provider-ui'),
        'config': stage_archive(args.config, manifest['config'], root / 'provider-config'),
    }
    owned_manifest = root / 'package-manifest.json'
    if owned_manifest.exists():
        staged = json.loads(owned_manifest.read_text())
        staged.update(originalWebAssetsIncluded=True, bootstrapIncluded=True, vendorAssetsRelicensed=False)
        owned_manifest.write_text(json.dumps(staged, indent=2) + '\n')
    (root / 'provider-package-manifest.json').write_text(json.dumps({
        'schemaVersion': 1,
        'originalFrontendIncluded': True,
        'accountStateIncluded': False,
        'personalDeviceProvisioningIncluded': False,
        'preservedVendorNotices': True,
        'materials': result,
    }, indent=2) + '\n')
    print(json.dumps(result))


if __name__ == '__main__':
    try:
        main()
    except (OSError, KeyError, ValueError, tarfile.TarError):
        raise SystemExit('PROVIDER_STAGING_FAILED: verify the pinned generic asset archives')
