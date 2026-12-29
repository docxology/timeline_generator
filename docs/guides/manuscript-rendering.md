# Manuscript rendering

Manuscript sources live in `docs/manuscript/`:

- `config.yaml` — paper metadata (`paper.title`,
  `Timeline Generator: A Browser-Based Temporal Knowledge Graph`,
  `paper.version` `2026.12.29`, authors, publication) and ordered `files`
- `references.bib` — bibliography
- ordered sections: `00_abstract.md`, `01_introduction.md`, `02_design.md`,
  `03_verification.md`, `04_scope.md`, `99_references.md`
- `preamble.md`, `MANUSCRIPT_STATUS.md`, `figure_registry.json`,
  `figures/` (saved fictional timeline capture), and `fixtures/` (fictional
  graph fixture)

## Offline validate, render, and check

The standard renderer validates that every listed section exists, is
non-empty, and has no unresolved placeholders, then writes Markdown and HTML
plus a deterministic SHA-256 manifest under `output/manuscript/` (needs
`pyyaml`):

```bash
python3 -m pip install pyyaml
python3 scripts/render_manuscript.py --root . --formats md,html --output-dir output/manuscript
python3 scripts/render_manuscript.py --root . --check
```

`output/manuscript/` is ignored by Git and never hand-edited.

## Pinned Template PDF render

The full render with `docxology/template` commit `87704fe`, Pandoc +
pandoc-crossref + XeLaTeX, the saved `figures/fictional-timeline.png` capture
and `figure_registry.json`, and the validation report
(`output/pdf/timeline_generator_combined.pdf`, `output/web/index.html`,
`output/reports/`) is documented in
[../manuscript/README.md](../manuscript/README.md#render-and-validate). It
requires no application server or provider account.
