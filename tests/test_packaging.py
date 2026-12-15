import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

from scripts.package_plugin import build


class PackagingTests(unittest.TestCase):
    def test_only_authored_example_sources_and_explicit_assets_are_packaged(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            files = {
                "plugin.json": "{}",
                "studio/__main__.py": "",
                "skills/explanation-video/SKILL.md": "skill",
                "examples/demo/scene.py": "source",
                "examples/demo/film.json": "{}",
                "examples/demo/notes.md": "notes",
                "examples/demo/assets/diagram.svg": "original asset",
                "examples/demo/media-v2/texts/cached.svg": "cache",
                "examples/demo/production-smoke/videos/partial_movie_file_list.txt": "private path",
                "examples/demo/custom-render/texts/cached.svg": "cache",
                "examples/demo/clock-check.json": "generated result",
            }
            for name, content in files.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content)
            with patch("scripts.package_plugin.ROOT", root):
                archive = build(root / "test.zip")
            with zipfile.ZipFile(archive) as package:
                names = set(package.namelist())
            expected = {name for name in files if name in {
                "plugin.json", "studio/__main__.py", "skills/explanation-video/SKILL.md",
                "examples/demo/scene.py", "examples/demo/film.json", "examples/demo/notes.md",
                "examples/demo/assets/diagram.svg"}}
            self.assertEqual(names, expected)
