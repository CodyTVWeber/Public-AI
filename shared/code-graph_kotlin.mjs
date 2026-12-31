import { jvmRefs, parseJvm, resolveJvm, kotlinDecls } from "./code-graph_jvm.mjs";

export const kotlinAdapter = {
  id: "kotlin",
  extensions: [".kt", ".kts"],
  parse: parseKotlin,
  resolve: resolveJvm,
};

function parseKotlin(source) {
  return jvmRefs(parseJvm(source, { javaStatic: false, decls: kotlinDecls }));
}
