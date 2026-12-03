import { makeFinding } from "./catalog.mjs";
import { WARN } from "./model.mjs";

const VERDICT = ["repository-naming", WARN];
const LANGUAGES = new Set(["kotlin", "java"]);
const REPOSITORY = /\b(?:class|interface|object)\s+(\w*Repository)\b/;
const HTTP_CLIENT = /@FeignClient|\b(?:RestTemplate|RestClient|RestOperations|WebClient|HttpClient|OkHttpClient)\b|\bimport\s+(?:feign|okhttp3|retrofit2)\./;

export function namingFindings(ctx) {
  const { src } = ctx;
  if (src.isTest || !LANGUAGES.has(src.lang) || !src.masked.some((text) => HTTP_CLIENT.test(text))) return [];
  const findings = [];
  for (let number = 1; number < src.masked.length; number++) {
    const found = REPOSITORY.exec(src.masked[number]);
    if (found && ctx.change.has(number)) findings.push(finding(src, { number, name: found[1] }));
  }
  return findings;
}

function finding(src, site) {
  return makeFinding([src.path, site.number], VERDICT, `${site.name} calls an external service; Repository implies a database`);
}
