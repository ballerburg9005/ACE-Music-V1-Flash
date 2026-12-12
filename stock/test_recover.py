import tempfile
import unittest
from pathlib import Path
import re
from recover import recover


class RecoveryTest(unittest.TestCase):
    def test_restore(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            exe = root / ".local/bin/acemusic"
            exe.parent.mkdir(parents=True)
            backup = exe.with_suffix(".original")
            form = (Path(__file__).resolve().parents[1]/"src/web/index.html").read_bytes()
            original = b"#!/bin/sh\nexit 0\n"+form
            damaged = re.sub(rb"(name=\"steps\"[^>]*?value=\")15\"",rb"\g<1>30\"",original)
            backup.write_bytes(original)
            backup.chmod(0o755)
            exe.write_bytes(damaged)
            recover(root)
            self.assertEqual(exe.read_bytes(),original)
            self.assertEqual(backup.read_bytes(),original)
            self.assertEqual(next(exe.parent.glob("before-recovery-*/*")).read_bytes(),damaged)
            recover(root)
            exe.write_bytes(b"unknown")
            with self.assertRaises(SystemExit):
                recover(root)
            self.assertEqual(exe.read_bytes(),b"unknown")
