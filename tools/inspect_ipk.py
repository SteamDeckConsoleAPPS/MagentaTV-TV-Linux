#!/usr/bin/env python3
"""Bounded, offline IPK inventory. It never executes or decrypts a member."""
import argparse
import gzip
import hashlib
import io
import json
import lzma
from pathlib import Path, PurePosixPath
import tarfile

MAX_ARCHIVE = 128 * 1024 * 1024
MAX_TAR = 192 * 1024 * 1024
MAX_ENTRIES = 20000
APP_FIELDS = ('id', 'title', 'version', 'type', 'main', 'vendor', 'resolution')


def ar_members(data):
    if not data.startswith(b'!<arch>\n'):
        raise ValueError('NOT_AR_ARCHIVE')
    position = 8
    while position < len(data):
        header = data[position:position + 60]
        if len(header) != 60 or header[58:60] != b'`\n':
            raise ValueError('AR_HEADER_INVALID')
        name = header[:16].decode('ascii').strip().rstrip('/')
        size = int(header[48:58].decode('ascii').strip())
        position += 60
        if size < 0 or position + size > len(data):
            raise ValueError('AR_RANGE_INVALID')
        yield name, data[position:position + size]
        position += size + (size & 1)


def inventory(source, output, selected=None):
    source = Path(source)
    if source.stat().st_size > MAX_ARCHIVE:
        raise ValueError('IPK_SIZE_LIMIT')
    original = source.read_bytes()
    output = Path(output)
    output.mkdir(mode=0o700, parents=True, exist_ok=True)
    output.chmod(0o700)
    entries, apps, control = [], [], {}
    extracted = []
    for name, body in ar_members(original):
        if not name.startswith(('data.tar', 'control.tar')):
            continue
        if name.endswith('.gz'):
            with gzip.GzipFile(fileobj=io.BytesIO(body)) as stream:
                raw = stream.read(MAX_TAR + 1)
        elif name.endswith('.xz'):
            with lzma.LZMAFile(io.BytesIO(body)) as stream:
                raw = stream.read(MAX_TAR + 1)
        elif name.endswith('.tar'):
            raw = body
        else:
            raise ValueError('TAR_COMPRESSION_UNSUPPORTED')
        if len(raw) > MAX_TAR:
            raise ValueError('TAR_EXPANSION_LIMIT')
        with tarfile.open(fileobj=io.BytesIO(raw), mode='r:') as archive:
            for item in archive:
                if len(entries) >= MAX_ENTRIES:
                    raise ValueError('ENTRY_COUNT_LIMIT')
                member = PurePosixPath(item.name)
                if member.is_absolute() or '..' in member.parts or '\\' in item.name:
                    raise ValueError('UNSAFE_MEMBER_PATH')
                record = {'container': name, 'path': item.name, 'bytes': item.size,
                          'kind': 'file' if item.isfile() else 'directory' if item.isdir() else 'other'}
                if item.isfile():
                    stream = archive.extractfile(item)
                    head = stream.read(16)
                    record['format'] = 'NCG' if head.startswith(b'NCGFILE_HEADER') else 'ELF' if head.startswith(b'\x7fELF') else 'other'
                    if member.name == 'appinfo.json' and record['format'] != 'NCG' and item.size <= 65536:
                        stream.seek(0)
                        try:
                            value = json.load(stream)
                            safe = {key: value[key] for key in APP_FIELDS if isinstance(value.get(key), str)}
                            if safe.get('id'):
                                apps.append(safe)
                        except (ValueError, UnicodeDecodeError, AttributeError):
                            record['metadataError'] = True
                    if name.startswith('control.tar') and member.name == 'control' and item.size <= 65536:
                        stream.seek(0)
                        for line in stream.read().decode('utf-8', 'replace').splitlines():
                            key, separator, value = line.partition(':')
                            if separator and key in ('Package', 'Version', 'Architecture', 'Section'):
                                control[key] = value.strip()
                    if selected and str(member).lstrip('./') == selected:
                        if record['format'] == 'NCG':
                            raise ValueError('PROTECTED_MEMBER_NOT_EXTRACTED')
                        target = output / 'selected-member' / member.name
                        target.parent.mkdir(mode=0o700, exist_ok=True)
                        stream.seek(0)
                        data = stream.read(item.size + 1)
                        if len(data) != item.size:
                            raise ValueError('MEMBER_SIZE_MISMATCH')
                        target.write_bytes(data)
                        target.chmod(0o600)
                        extracted.append({'member': item.name, 'file': str(target),
                                          'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
                                          'headerHex': data[:16].hex()})
                entries.append(record)
    result = {'schemaVersion': 1, 'artifact': source.name, 'bytes': len(original),
              'sha256': hashlib.sha256(original).hexdigest(), 'control': control, 'apps': apps,
              'regularFiles': sum(x['kind'] == 'file' for x in entries),
              'ncgMarkedFiles': sum(x.get('format') == 'NCG' for x in entries),
              'outerElfFiles': sum(x.get('format') == 'ELF' for x in entries),
              'entries': entries, 'selectedMembers': extracted,
              'codeExecuted': False, 'decryptionPerformed': False, 'networkRequests': False}
    target = output / 'inventory.json'
    target.write_text(json.dumps(result, indent=2) + '\n')
    target.chmod(0o600)
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('--output', type=Path, default=Path('build/research'))
    parser.add_argument('--select-member', help='Optional exact non-NCG member, extracted privately for static analysis')
    arguments = parser.parse_args()
    result = inventory(arguments.input, arguments.output, arguments.select_member)
    print(json.dumps({key: value for key, value in result.items() if key != 'entries'}))
