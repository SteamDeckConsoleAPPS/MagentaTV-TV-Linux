import gzip
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest

from inspect_ipk import inventory


def ipk(entries):
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode='w') as archive:
        for name, body in entries:
            member = tarfile.TarInfo(name)
            member.size = len(body)
            archive.addfile(member, io.BytesIO(body))
    body = gzip.compress(raw.getvalue())
    header = ('%-16s%-12s%-6s%-6s%-8s%-10s`\n' %
              ('data.tar.gz/', 0, 0, 0, '100600', len(body))).encode('ascii')
    return b'!<arch>\n' + header + body + (b'\n' if len(body) % 2 else b'')


class InventoryTests(unittest.TestCase):
    def run_fixture(self, entries, selected=None):
        root = Path(self.directory.name)
        source = root / 'fixture.ipk'
        source.write_bytes(ipk(entries))
        return inventory(source, root / 'output', selected)

    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix='tv-ipk-test-')
        self.addCleanup(self.directory.cleanup)

    def test_metadata_and_protection_are_separate(self):
        result = self.run_fixture([
            ('usr/palm/applications/example/appinfo.json', json.dumps({
                'id': 'example', 'type': 'web', 'main': 'index.html',
                'privateUnselectedField': 'not exported'}).encode()),
            ('usr/palm/applications/example/index.html', b'NCGFILE_HEADER' + b'opaque'),
        ])
        self.assertEqual(result['regularFiles'], 2)
        self.assertEqual(result['ncgMarkedFiles'], 1)
        self.assertNotIn('privateUnselectedField', result['apps'][0])
        self.assertFalse(result['codeExecuted'])

    def test_traversal_is_rejected_without_writing_outside_output(self):
        with self.assertRaisesRegex(ValueError, 'UNSAFE_MEMBER_PATH'):
            self.run_fixture([('../outside', b'not written')], '../outside')
        self.assertFalse((Path(self.directory.name) / 'outside').exists())

    def test_selected_protected_source_is_not_decrypted_or_extracted(self):
        with self.assertRaisesRegex(ValueError, 'PROTECTED_MEMBER_NOT_EXTRACTED'):
            self.run_fixture([('index.html', b'NCGFILE_HEADER' + b'opaque')], 'index.html')
        self.assertFalse((Path(self.directory.name) / 'output/selected-member/index.html').exists())


if __name__ == '__main__':
    unittest.main()
