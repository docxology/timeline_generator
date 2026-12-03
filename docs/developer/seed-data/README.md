# Seed data development

The `seed-data` workspace package supplies the initial Fuller network.
See the [package overview](../seed-data.md), [record sources](source.md),
and [integrity tests](tests.md).

From the workspace root, run `pnpm --filter seed-data test src/__tests__` to
check the record shapes and references. The [fictional manuscript fixture](../../manuscript/fixtures/fictional-graph.json)
is a separate input for the browser demonstration.
