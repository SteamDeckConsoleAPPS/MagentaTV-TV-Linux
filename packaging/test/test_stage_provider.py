import hashlib
import importlib.util
import io
from pathlib import Path
import tarfile
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('provider_stage', Path(__file__).parents[1] / 'stage-provider.py')
stage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage)


class ProviderStageTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.content = b'generic non-personal fixture'
        self.entry = {'path': 'index.html', 'bytes': len(self.content), 'sha256': hashlib.sha256(self.content).hexdigest()}

    def archive(self, members):
        filename = self.root / 'input.tar.xz'
        with tarfile.open(filename, mode='w:xz') as output:
            for name, kind, content in members:
                entry = tarfile.TarInfo(name)
                if kind == 'link':
                    entry.type = tarfile.SYMTYPE
                    entry.linkname = 'index.html'
                else:
                    entry.size = len(content)
                output.addfile(entry, io.BytesIO(content) if kind != 'link' else None)
        return filename, {'sha256': stage.digest_file(filename), 'files': [self.entry]}

    def test_exact_pinned_set_stages_with_regular_mode(self):
        filename, manifest = self.archive([('index.html', 'file', self.content)])
        destination = self.root / 'provider-ui'
        result = stage.stage_archive(filename, manifest, destination)
        self.assertEqual(result['files'], 1)
        self.assertEqual((destination / 'index.html').read_bytes(), self.content)
        self.assertEqual(destination.stat().st_mode & 0o777, 0o755)
        self.assertEqual((destination / 'index.html').stat().st_mode & 0o777, 0o644)

    def test_wrong_archive_hash_fails_without_destination(self):
        filename, manifest = self.archive([('index.html', 'file', self.content)])
        manifest['sha256'] = '0' * 64
        with self.assertRaisesRegex(ValueError, 'ARCHIVE_HASH'):
            stage.stage_archive(filename, manifest, self.root / 'provider-ui')
        self.assertFalse((self.root / 'provider-ui').exists())

    def test_traversal_and_symlink_are_rejected(self):
        for name, kind in [('../account.json', 'file'), ('index.html', 'link')]:
            with self.subTest(name=name, kind=kind):
                filename, manifest = self.archive([(name, kind, self.content)])
                with self.assertRaisesRegex(ValueError, 'UNSAFE'):
                    stage.stage_archive(filename, manifest, self.root / 'provider-ui')
                self.assertFalse((self.root / 'provider-ui').exists())

    def test_unlisted_and_duplicate_files_are_rejected(self):
        for members in [[('session.json', 'file', self.content)], [('index.html', 'file', self.content)] * 2]:
            with self.subTest(members=members):
                filename, manifest = self.archive(members)
                with self.assertRaisesRegex(ValueError, 'UNLISTED_OR_DUPLICATE'):
                    stage.stage_archive(filename, manifest, self.root / 'provider-ui')
                self.assertFalse((self.root / 'provider-ui').exists())

    def test_wrong_file_content_is_rejected(self):
        filename, manifest = self.archive([('index.html', 'file', b'x' * len(self.content))])
        with self.assertRaisesRegex(ValueError, 'FILE_HASH'):
            stage.stage_archive(filename, manifest, self.root / 'provider-ui')

    def test_incomplete_set_and_existing_destination_are_rejected(self):
        filename, manifest = self.archive([])
        with self.assertRaisesRegex(ValueError, 'INCOMPLETE'):
            stage.stage_archive(filename, manifest, self.root / 'provider-ui')
        destination = self.root / 'provider-ui'
        destination.mkdir()
        with self.assertRaisesRegex(ValueError, 'DESTINATION'):
            stage.stage_archive(filename, manifest, destination)


if __name__ == '__main__':
    unittest.main()
