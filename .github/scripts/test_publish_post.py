#!/usr/bin/env python3
"""Regression tests for the public journal's owner-only publishing policy."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

PUBLISH_SCRIPT = Path(__file__).with_name("publish_post.py").resolve()
VALID_POST = {
    "POST_TITLE": "Owner-only publishing policy test",
    "POST_EXCERPT": "A valid summary long enough to meet the public journal publishing requirements.",
    "POST_CATEGORY": "systems",
    "POST_TAGS": "Linux, security, Linux",
    "POST_CONTENT": (
        "This is a test article body used to verify owner-only public publishing. "
        "It contains enough text to satisfy the journal's minimum content length. "
    ) * 3,
}


def run_publisher(actor, directory, overrides=None):
    env = os.environ.copy()
    env.update(VALID_POST)
    env["PUBLISH_ACTOR"] = actor
    if overrides:
        env.update(overrides)
    return subprocess.run(
        [sys.executable, str(PUBLISH_SCRIPT)],
        cwd=directory,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )


class OwnerOnlyPublishingTests(unittest.TestCase):
    def test_non_owner_is_rejected_without_creating_a_post(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = run_publisher("someone-else", tmp)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("Only KernelGhost-gif can publish", result.stdout)
            self.assertFalse((Path(tmp) / "posts" / "index.json").exists())

    def test_username_match_is_exact(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = run_publisher("kernelghost-gif", tmp)
            self.assertNotEqual(result.returncode, 0)
            self.assertFalse((Path(tmp) / "posts" / "index.json").exists())

    def test_owner_post_is_written_with_fixed_author(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = run_publisher("KernelGhost-gif", tmp)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            posts = json.loads((Path(tmp) / "posts" / "index.json").read_text(encoding="utf-8"))
            self.assertEqual(len(posts), 1)
            self.assertEqual(posts[0]["author"], "KernelGhost-gif")
            self.assertEqual(posts[0]["category"], "systems")

    def test_duplicate_title_gets_a_unique_slug(self):
        with tempfile.TemporaryDirectory() as tmp:
            first = run_publisher("KernelGhost-gif", tmp)
            second = run_publisher("KernelGhost-gif", tmp)
            self.assertEqual(first.returncode, 0, first.stdout + first.stderr)
            self.assertEqual(second.returncode, 0, second.stdout + second.stderr)
            posts = json.loads((Path(tmp) / "posts" / "index.json").read_text(encoding="utf-8"))
            self.assertEqual(len(posts), 2)
            self.assertNotEqual(posts[0]["slug"], posts[1]["slug"])

    def test_owner_cannot_publish_invalid_content(self):
        with tempfile.TemporaryDirectory() as tmp:
            result = run_publisher("KernelGhost-gif", tmp, {"POST_CONTENT": "too short"})
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("Article body must contain", result.stdout)
            self.assertFalse((Path(tmp) / "posts" / "index.json").exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
