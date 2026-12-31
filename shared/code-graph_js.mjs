import { importSpecifiers } from "./code-graph_js-parse.mjs";

export const jsAdapter = {
  id: "js",
  extensions: [".mjs", ".js", ".cjs", ".jsx", ".ts", ".tsx"],
  parse: parseJs,
  resolve: resolveJs,
};

function parseJs(source) {
  return importSpecifiers(source).map((spec) => ({ kind: "import", spec }));
}

function resolveJs(ref, ctx) {
  const hit = ctx.resolveRelative({
    repoRoot: ctx.repoRoot,
    fromRel: ctx.fromRel,
    spec: ref.spec,
    fileSet: ctx.fileSet,
    warnings: ctx.warnings,
    extensions: ctx.extensions,
  });
  return hit ? [hit] : [];
}
