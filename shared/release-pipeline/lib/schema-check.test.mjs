import assert from "node:assert/strict";
import test from "node:test";
import { bindSchema, schemaErrors } from "./schema-check.mjs";
import { readSchema } from "./load-config.mjs";

test("schema rejects unknown top-level key", () => {
  const schema = bindSchema(readSchema());
  const errors = schemaErrors(schema, { extra: 1 });
  assert.match(errors.join(" "), /unknown/);
});

test("schema accepts empty object", () => {
  const schema = bindSchema(readSchema());
  assert.deepEqual(schemaErrors(schema, {}), []);
});
