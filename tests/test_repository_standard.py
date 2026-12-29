"""Repository-standard checks for timeline_generator.

These Python tests validate the standard documentation/manuscript/versioning
surfaces against real repository files. The application's own Vitest suites
under packages/* are run separately by ``pnpm test`` (Node/pnpm is the primary
stack). No mocks are used; every assertion reads tracked repository files.
"""

from __future__ import annotations

import json
import re
import tomllib
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
PLACEHOLDER = re.compile(r"\{\{[^{}]+\}\}|<<[A-Z][A-Z0-9_]+>>")


def _load_yaml(rel: str) -> dict:
    return yaml.safe_load((ROOT / rel).read_text(encoding="utf-8"))


def _config() -> dict:
    return _load_yaml("docs/manuscript/config.yaml")


def test_required_standard_docs_exist() -> None:
    for rel in (
        "docs/README.md",
        "docs/repository-standard.md",
        "docs/documentation-index.md",
        "docs/verification.md",
        "docs/manuscript/README.md",
        "docs/manuscript/config.yaml",
        "docs/manuscript/references.bib",
        "docs/api/README.md",
        "docs/api/index.md",
        "docs/releases/v0.1.0.md",
        "CONTRIBUTING.md",
        "AGENTS.md",
        "CITATION.cff",
        "CHANGELOG.md",
        "compliance_profile.yaml",
    ):
        path = ROOT / rel
        assert path.is_file() and path.stat().st_size > 0, rel


def test_manuscript_sections_exist_and_are_placeholder_free() -> None:
    config = _config()
    files = config.get("files")
    assert isinstance(files, list) and files, "config.yaml files must be a non-empty list"
    base = (ROOT / "docs" / "manuscript").resolve()
    for name in files:
        path = (base / name).resolve()
        assert path.is_relative_to(base), f"{name} escapes docs/manuscript/"
        assert path.is_file() and path.stat().st_size > 0, f"missing or empty section: {name}"
        text = path.read_text(encoding="utf-8")
        assert not PLACEHOLDER.search(text), f"unresolved placeholder in {name}"
    assert config["paper"]["version"] == "2026.12.29"
    assert config["paper"]["title"].strip()
    assert config["authors"]
    bib = (base / "references.bib").read_text(encoding="utf-8")
    assert "@" in bib, "references.bib must contain BibTeX entries"


def test_versions_align_across_node_and_python_surfaces() -> None:
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    pyproject = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    citation = (ROOT / "CITATION.cff").read_text(encoding="utf-8")
    changelog = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    config = _config()

    version = package["version"]
    assert version == "2026.12.29"
    assert pyproject["project"]["version"] == version
    assert re.search(r'^version:\s*["\']?2026\.12\.29["\']?\s*$', citation, re.MULTILINE)
    assert config["paper"]["version"] == version
    headings = [
        m.group(1).strip()
        for m in re.finditer(r"^##\s+\[?([^\]\s]+)\]?", changelog, re.MULTILINE)
        if m.group(1).strip().lower() != "unreleased"
    ]
    assert headings and headings[0] == version
    assert "## [Unreleased]" in changelog

    for child in sorted((ROOT / "packages").glob("*/package.json")):
        child_version = json.loads(child.read_text(encoding="utf-8"))["version"]
        assert child_version == version, f"{child} version {child_version} != {version}"


def test_ci_runs_node_tests_python_tests_and_manuscript_checks() -> None:
    workflow = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "pnpm test" in workflow
    assert "pytest" in workflow
    assert "render_manuscript.py" in workflow and "--check" in workflow
    assert "check_versioning.py" in workflow
    for line in workflow.splitlines():
        if "uses:" in line:
            assert re.search(r"uses:\s+\S+@[0-9a-f]{40}\b", line), f"action not pinned by SHA: {line.strip()}"


def test_standard_docs_do_not_contain_machine_local_paths() -> None:
    for path in sorted((ROOT / "docs").rglob("*.md")):
        text = path.read_text(encoding="utf-8", errors="replace")
        assert not re.search(r"/(?:Users|home)/[A-Za-z0-9._-]+/", text), str(path)
