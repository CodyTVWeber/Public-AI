import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { resolveConfig } from "../../config-resolve.mjs";

const EMPTY = { printer: "", lp_options: [], coords: null, todos_adapter: "" };

describe("resolveConfig", () => {
  test("empty raw is empty resolved", () => {
    assert.deepEqual(resolveConfig({}), EMPTY);
    assert.deepEqual(resolveConfig(undefined), EMPTY);
  });

  test("flat printer string and coords", () => {
    assert.deepEqual(
      resolveConfig({ printer: "example-printer", coords: { lat: 0, lon: 1 } }),
      { printer: "example-printer", lp_options: [], coords: { lat: 0, lon: 1 }, todos_adapter: "" },
    );
  });

  test("identity.printer and wx_lat/wx_lon", () => {
    assert.deepEqual(
      resolveConfig({ identity: { printer: "example-printer", wx_lat: 0, wx_lon: 1 } }),
      { printer: "example-printer", lp_options: [], coords: { lat: 0, lon: 1 }, todos_adapter: "" },
    );
  });

  test("identity as a name string does not hide flat printer", () => {
    const got = resolveConfig({ identity: "Your Name", printer: "example-printer" });
    assert.equal(got.printer, "example-printer");
  });

  test("flat keys win over identity aliases", () => {
    const got = resolveConfig({
      printer: "flat-printer",
      coords: { lat: 2, lon: 3 },
      identity: { printer: "nested-printer", wx_lat: 8, wx_lon: 9 },
    });
    assert.equal(got.printer, "flat-printer");
    assert.deepEqual(got.coords, { lat: 2, lon: 3 });
  });

  test("printer.name and printer.lp_options", () => {
    const got = resolveConfig({
      printer: { name: "example-printer", lp_options: ["sides=two-sided-long-edge", "fit-to-page"] },
    });
    assert.equal(got.printer, "example-printer");
    assert.deepEqual(got.lp_options, ["sides=two-sided-long-edge", "fit-to-page"]);
  });

  test("print.options maps to lp_options", () => {
    const got = resolveConfig({ printer: "example-printer", print: { options: ["fit-to-page"] } });
    assert.deepEqual(got.lp_options, ["fit-to-page"]);
  });

  test("print.options wins over printer.lp_options", () => {
    const got = resolveConfig({
      printer: { name: "example-printer", lp_options: ["media=letter"] },
      print: { options: ["fit-to-page"] },
    });
    assert.deepEqual(got.lp_options, ["fit-to-page"]);
  });

  test("empty option lists fall through", () => {
    const got = resolveConfig({
      print: { options: [] },
      printer: { name: "example-printer", lp_options: ["fit-to-page"] },
    });
    assert.deepEqual(got.lp_options, ["fit-to-page"]);
  });

  test("invalid or partial coords stay null", () => {
    assert.equal(resolveConfig({ coords: { lat: "x", lon: 1 } }).coords, null);
    assert.equal(resolveConfig({ coords: { lat: 1 } }).coords, null);
    assert.equal(resolveConfig({ identity: { wx_lat: 1 } }).coords, null);
  });

  test("zero latitude is a coordinate", () => {
    assert.deepEqual(resolveConfig({ identity: { wx_lat: 0, wx_lon: 0 } }).coords, { lat: 0, lon: 0 });
  });

  test("todos.adapter, adapter, and identity.todos_adapter", () => {
    assert.equal(resolveConfig({ todos: { adapter: "./a.mjs" } }).todos_adapter, "./a.mjs");
    assert.equal(resolveConfig({ adapter: "./b.mjs" }).todos_adapter, "./b.mjs");
    assert.equal(resolveConfig({ identity: { todos_adapter: "./c.mjs" } }).todos_adapter, "./c.mjs");
  });

  test("resolved shape is idempotent", () => {
    const once = resolveConfig({
      identity: { printer: "example-printer", wx_lat: 0, wx_lon: 1 },
      print: { options: ["fit-to-page"] },
      todos: { adapter: "./a.mjs" },
    });
    assert.deepEqual(resolveConfig(once), once);
  });
});
