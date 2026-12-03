# Developer guides

Use the [workspace map](workspace.md) to locate source files and the
[architecture guide](../architecture.md) to follow the data flow. Set up the
pinned Node and pnpm environment before building or testing. [Getting started](../getting-started.md#install-and-verify)

| Area | Guide |
| --- | --- |
| REST routes, graph store, and backend tests | [Backend](backend/README.md) |
| Browser client, graph, timeline, and state | [Frontend](frontend/README.md) |
| Types, schemas, and graph constants | [Shared](shared/README.md) |
| Seed records and integrity checks | [Seed data](seed-data/README.md) |

## Verify a software manuscript render

Follow the [pinned Template procedure](../manuscript/README.md#render-and-validate).
Record the source commit and tree, the renderer commit, the tool versions,
and the `SOURCE_DATE_EPOCH` used for the render. From the Timeline Generator
checkout, record the manuscript tree and the bytes of its fixture and figure.

```sh
git rev-parse HEAD 'HEAD^{tree}' HEAD:docs/manuscript HEAD:packages
git show -s --format=%ct HEAD
sha256sum docs/manuscript/fixtures/fictional-graph.json \
  docs/manuscript/figures/fictional-timeline.png docs/manuscript/figure_registry.json
```

Stage the checked-in capture and registry as directed by the render guide.
Keep the PDF, HTML, `artifact_manifest.json`, `validation_report.json`, and
`rendered_provenance.json` together. Check the capture placement and the HTML
links. The render uses the saved capture. When citing application tests or a
browser capture, record the commit, lockfile, and runtime that produced that
evidence. [Verification scope](../manuscript/03_verification.md)
