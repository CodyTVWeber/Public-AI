import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { parseJson } from "./parse-json.mjs";
import { packagesFromLockfile } from "./supply-chain-lockfile.mjs";
import { mapPool } from "./supply-chain-pool.mjs";
import { packumentUrl } from "./supply-chain-registry.mjs";
import { isFirstParty, resolveBase } from "./check-release-age_args.mjs";

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const FETCH_CONCURRENCY = 8;
const MS_PER_DAY = 86_400_000;
const HTTP_OK_MIN = 200;
const HTTP_OK_MAX = 300;

export async function checkAge(ctx) {
  const packages = loadPackages(ctx);
  if (packages.error) return failMessage(ctx.deps, packages.error);
  if (packages.skip) {
    ctx.deps.stdout.write(`${packages.skip}\n`);
    return EXIT_OK;
  }
  const probe = await ctx.deps.probe({
    registry: ctx.config.registry,
    fetchImpl: ctx.deps.fetchImpl,
  });
  if (!probe.online) return offlinePath(ctx);
  return onlinePath(ctx, packages.list);
}

export function defaultGitDiffQuiet(opts) {
  const ran = spawnSync(
    "git",
    ["diff", "--quiet", opts.base, "--", ...opts.lockfiles],
    { cwd: opts.cwd, encoding: "utf8" },
  );
  if (ran.status === 0) return { changed: false };
  if (ran.status === 1) return { changed: true };
  return { error: `release-age: git diff failed vs ${opts.base}` };
}

function loadPackages(ctx) {
  const found = new Map();
  const cwd = ctx.deps.cwd || process.cwd();
  let readable = 0;
  for (const lockfile of ctx.config.lockfiles) {
    const loaded = readLockPackages(cwd, lockfile);
    if (loaded.missing) continue;
    if (loaded.error) return loaded;
    readable += 1;
    for (const pkg of loaded.list) found.set(`${pkg.name}@${pkg.version}`, pkg);
  }
  if (!readable) return { skip: "release-age: no lockfile present; skipped" };
  return { list: [...found.values()] };
}

function readLockPackages(cwd, lockfile) {
  const text = readLockText(resolve(cwd, lockfile));
  if (text.error) return { missing: true };
  const list = packagesFromLockfile(text.value);
  if (!list) return { error: `release-age: invalid lockfile JSON ${lockfile}` };
  return { list };
}

function readLockText(path) {
  try {
    return { value: readFileSync(path, "utf8") };
  } catch {
    return { error: true };
  }
}

async function onlinePath(ctx, packages) {
  const checked = packages.filter((pkg) => !isFirstParty(pkg.name, ctx.config.first_party));
  const times = await mapPool({
    items: checked,
    limit: FETCH_CONCURRENCY,
    mapper: (pkg) => fetchPublishTime(ctx, pkg),
  });
  return publishResult(ctx, collectReport({ ctx, packages: checked, times }));
}

function collectReport(opts) {
  const violations = [];
  const errors = [];
  const now = opts.ctx.deps.now();
  const days = opts.ctx.config.days;
  for (let index = 0; index < opts.packages.length; index += 1) {
    const row = opts.times[index];
    if (row.error) errors.push(row.error);
    else if (isTooYoung({ publishedAt: row.publishedAt, now, days })) {
      violations.push(formatViolation({
        pkg: opts.packages[index],
        publishedAt: row.publishedAt,
        now,
        days,
      }));
    }
  }
  return { violations, errors };
}

async function fetchPublishTime(ctx, pkg) {
  const url = packumentUrl(ctx.config.registry, pkg.name);
  const response = await fetchOrError(ctx.deps.fetchImpl, url, pkg.name);
  if (response.error) return response;
  return readPublishTime(pkg, response.value);
}

async function fetchOrError(fetchImpl, url, name) {
  try {
    return { value: await fetchImpl(url) };
  } catch (error) {
    return { error: `release-age: fetch failed ${name}: ${error.message || error}` };
  }
}

async function readPublishTime(pkg, response) {
  if (response.status < HTTP_OK_MIN || response.status >= HTTP_OK_MAX) {
    return { error: `release-age: HTTP ${response.status} for ${pkg.name}` };
  }
  const body = parseJson(await response.text());
  if (!body || typeof body !== "object") {
    return { error: `release-age: invalid packument JSON for ${pkg.name}` };
  }
  const stamp = body.time?.[pkg.version];
  if (!stamp) return { error: `release-age: missing time[${pkg.version}] for ${pkg.name}` };
  const publishedAt = Date.parse(stamp);
  if (Number.isNaN(publishedAt)) {
    return { error: `release-age: invalid time[${pkg.version}] for ${pkg.name}` };
  }
  return { publishedAt };
}

function offlinePath(ctx) {
  const base = resolveBase(ctx.args.base, ctx.deps.env);
  const changed = ctx.deps.lockfilesChanged({
    cwd: ctx.deps.cwd || process.cwd(),
    base,
    lockfiles: ctx.config.lockfiles,
  });
  if (changed.error) return failMessage(ctx.deps, changed.error);
  if (changed.changed) {
    return failMessage(
      ctx.deps,
      `release-age: registry unreachable; lockfile changed vs ${base}; fail closed`,
    );
  }
  ctx.deps.stdout.write("release-age: registry unreachable; lockfiles unchanged; skipped\n");
  return EXIT_OK;
}

function publishResult(ctx, report) {
  if (ctx.args.json) {
    ctx.deps.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    for (const line of report.errors) ctx.deps.stderr.write(`${line}\n`);
    for (const line of report.violations) ctx.deps.stdout.write(`${line}\n`);
    ctx.deps.stdout.write(
      `release-age: ${report.violations.length} violation(s), ${report.errors.length} error(s)\n`,
    );
  }
  if (report.errors.length || report.violations.length) return EXIT_FAIL;
  return EXIT_OK;
}

function formatViolation(opts) {
  const ageDays = Math.floor((opts.now - opts.publishedAt) / MS_PER_DAY);
  const iso = new Date(opts.publishedAt).toISOString();
  return `${opts.pkg.name}@${opts.pkg.version} published ${iso} (${ageDays}d < ${opts.days}d)`;
}

function isTooYoung(opts) {
  return opts.now - opts.publishedAt < opts.days * MS_PER_DAY;
}

function failMessage(deps, message) {
  deps.stderr.write(`${message}\n`);
  return EXIT_FAIL;
}

export { EXIT_OK, EXIT_FAIL };
