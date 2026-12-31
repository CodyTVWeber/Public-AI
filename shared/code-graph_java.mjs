import { javaDecls, jvmRefs, parseJvm, resolveJvm } from "./code-graph_jvm.mjs";

export const javaAdapter = {
  id: "java",
  extensions: [".java"],
  parse: parseJava,
  resolve: resolveJvm,
};

function parseJava(source) {
  return jvmRefs(parseJvm(source, { javaStatic: true, decls: javaDecls }));
}
