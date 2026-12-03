# seed-data/src/__tests__/

Referential integrity tests live in [`data-integrity.test.ts`](../../../packages/seed-data/src/__tests__/data-integrity.test.ts).

Validates:

- Every edge `sourceId` and `targetId` exists in the persons array
- Every event `personId` exists in the persons array
- All required fields are present and well-typed
- Confidence values are in [0, 1]
- No duplicate IDs
