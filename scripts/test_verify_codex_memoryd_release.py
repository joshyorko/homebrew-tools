"""Tests use only synthetic release archives and temporary directories."""

import argparse
import hashlib
import io
import json
from pathlib import Path
import tarfile
import tempfile
import unittest

import verify_codex_memoryd_release as verify

COMMIT = "a" * 40
RELEASE = "0.1.1"
BUILD = "20261029120000.aaaaaaaaaaaa"


def make_archive(path, content, name="codex-memoryd", extra=False):
    with tarfile.open(path, "w:gz") as bundle:
        info = tarfile.TarInfo(name)
        info.mode = 0o755
        info.size = len(content)
        bundle.addfile(info, io.BytesIO(content))
        if extra:
            bundle.addfile(tarfile.TarInfo("extra"))


class OfficialReleaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.official = self.root / "official"
        self.output = self.root / "dist"
        self.official.mkdir()
        records = []
        lines = []
        for target in verify.TARGETS:
            name = f"codex-memoryd-v{RELEASE}-{target}.tar.gz"
            official = self.official / name
            make_archive(official, target.encode())
            digest = hashlib.sha256(official.read_bytes()).hexdigest()
            records.append(dict(name=name, target=target, sha256=digest, size_bytes=official.stat().st_size))
            lines.append(f"{digest}  {name}\n")
        (self.official / "SHA256SUMS").write_text("".join(lines))
        (self.official / "provenance.json").write_text(json.dumps(dict(
            repository="joshyorko/codex-memoryd", ref=f"refs/tags/v{RELEASE}",
            commit=COMMIT, package_version=RELEASE, schema_version=2, artifacts=records)))
        self.args = argparse.Namespace(official=self.official, output=self.output,
                                       commit=COMMIT, version=RELEASE, build_version=BUILD)

    def test_reuses_exact_verified_upstream_archive_bytes(self):
        verify.verify_release(self.args)
        for target in verify.TARGETS:
            original = self.official / f"codex-memoryd-v{RELEASE}-{target}.tar.gz"
            copied = self.output / f"codex-memoryd-{BUILD}-{target}.tar.gz"
            self.assertEqual(copied.read_bytes(), original.read_bytes())
            record = json.loads((self.output / f"provenance-{target}.json").read_text())
            self.assertEqual(record["distribution"], "verified byte-identical upstream archive")
            self.assertNotIn("binary_comparison", record)
            self.assertEqual(record["official_release"], f"v{RELEASE}")
            self.assertEqual(record["official_archive_sha256"], hashlib.sha256(original.read_bytes()).hexdigest())

    def test_rejects_unsafe_signed_archive_shape_before_staging(self):
        name = f"codex-memoryd-v{RELEASE}-{verify.TARGETS[-1]}.tar.gz"
        archive = self.official / name
        provenance = self.official / "provenance.json"
        checksums = self.official / "SHA256SUMS"
        original_checksums = checksums.read_text()
        release = json.loads(provenance.read_text())
        for member, extra in [("../codex-memoryd", False), ("codex-memoryd", True)]:
            with self.subTest(member=member, extra=extra):
                make_archive(archive, b"binary", name=member, extra=extra)
                digest = hashlib.sha256(archive.read_bytes()).hexdigest()
                release["artifacts"][-1].update(sha256=digest, size_bytes=archive.stat().st_size)
                provenance.write_text(json.dumps(release))
                checksums.write_text("".join(
                    f"{digest}  {name}\n" if line.endswith(f"  {name}\n") else line
                    for line in original_checksums.splitlines(keepends=True)))
                with self.assertRaisesRegex(ValueError, "archive must contain|metadata is invalid"):
                    verify.verify_release(self.args)
                self.assertFalse(self.output.exists())

    def test_rejects_wrong_source_or_tampered_official_archive(self):
        path = self.official / "provenance.json"
        original = path.read_text()
        altered = json.loads(original)
        altered["commit"] = "b" * 40
        path.write_text(json.dumps(altered))
        with self.assertRaises(ValueError):
            verify.verify_release(self.args)
        path.write_text(original)
        archive = self.official / f"codex-memoryd-v{RELEASE}-{verify.TARGETS[0]}.tar.gz"
        archive.write_bytes(b"tampered")
        with self.assertRaises(ValueError):
            verify.verify_release(self.args)

    def test_rejects_wrong_tap_identity_and_unexpected_assets(self):
        self.args.build_version = "20261029120000.bbbbbbbbbbbb"
        with self.assertRaises(ValueError):
            verify.verify_release(self.args)
        self.args.build_version = BUILD
        (self.official / "unexpected.txt").write_text("unexpected")
        with self.assertRaises(ValueError):
            verify.verify_release(self.args)

    def test_rejects_wrong_size_and_duplicate_checksum_before_staging(self):
        provenance = self.official / "provenance.json"
        original = provenance.read_text()
        release = json.loads(original)
        release["artifacts"][-1]["size_bytes"] += 1
        provenance.write_text(json.dumps(release))
        with self.assertRaisesRegex(ValueError, "checksum mismatch"):
            verify.verify_release(self.args)
        self.assertFalse(self.output.exists())

        provenance.write_text(original)
        checksums = self.official / "SHA256SUMS"
        contents = checksums.read_text()
        checksums.write_text(contents + contents.splitlines(keepends=True)[0])
        with self.assertRaisesRegex(ValueError, "malformed or ambiguous"):
            verify.verify_release(self.args)
        self.assertFalse(self.output.exists())

    def test_refuses_to_overwrite_existing_candidate(self):
        self.output.mkdir()
        retained = self.output / "sentinel"
        retained.write_text("preserve me")
        with self.assertRaises(FileExistsError):
            verify.verify_release(self.args)
        self.assertEqual(list(self.output.iterdir()), [retained])
        self.assertEqual(retained.read_text(), "preserve me")


if __name__ == "__main__":
    unittest.main()
