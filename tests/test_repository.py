"""Run from a fresh checkout to catch missing release inputs and broken links."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class RepositoryTests(unittest.TestCase):
    def test_build_helpers(self):
        for batch in ROOT.glob('*.bat'):
            for name in re.findall(r'tools\\build\\([\w.]+)', batch.read_text(encoding='utf-8')):
                with self.subTest(batch=batch.name, helper=name):
                    self.assertTrue((ROOT / 'tools/build' / name).is_file())

    def test_local_links(self):
        for doc in (ROOT / 'README.md', ROOT / 'docs/README_EN.md', ROOT / 'docs/RELEASE_CHECKLIST.md'):
            for link in re.findall(r'\]\(([^)#]+)\)', doc.read_text(encoding='utf-8')):
                if '://' not in link:
                    with self.subTest(doc=doc.name, link=link):
                        self.assertTrue((doc.parent / link).exists())
