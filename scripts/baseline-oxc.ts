#!/usr/bin/env node
// oxlint-disable effecttsgo/node-builtin-import, effecttsgo/global-console, t3code/no-global-process-runtime -- `link` runs from the root `prepare` hook, where filtered installs may lack Effect.
// The published Oxlint, Oxfmt and Oxc parser binaries crash with SIGILL (exit code 132) on x64 CPUs
// without AVX2. `build` compiles the installed versions for generic x86-64 into a per-user cache, and
// `link` puts them over the published ones. Every other machine skips both.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";

interface Binding {
  readonly tag: string;
  readonly crate: "oxlint" | "oxfmt" | "oxc_parser_napi";
  /** The `@effect/tsgo` version whose patches this Oxlint carries. */
  readonly effectVersion?: string;
  readonly installed: string;
  readonly cached: string;
}

const store = NodePath.join(NodePath.dirname(import.meta.dirname), "node_modules/.pnpm");
const cacheDir = NodePath.join(
  process.env.XDG_CACHE_HOME || NodePath.join(NodeOS.homedir(), ".cache"),
  "t3code-baseline-oxc",
);

function needsBaseline() {
  if (process.platform !== "linux" || process.arch !== "x64") return false;
  return !/^flags\s*:.*\bavx2\b/m.test(NodeFS.readFileSync("/proc/cpuinfo", "utf8"));
}

function installedVersions(packageName: string) {
  const prefix = `${packageName.replace("/", "+")}@`;
  if (!NodeFS.existsSync(store)) return [];
  return NodeFS.readdirSync(store)
    .filter((entry) => entry.startsWith(prefix))
    .map((entry) => ({
      version: entry.slice(prefix.length),
      directory: NodePath.join(store, entry, "node_modules", packageName),
    }));
}

/** Only some published parser versions need AVX2, and the older ones would take long to build. */
function parserCrashes(binding: string) {
  const parse = `require(process.argv[1]).parseSync("a.ts", "const a: number = 1")`;
  return NodeChildProcess.spawnSync(process.execPath, ["-e", parse, binding]).signal === "SIGILL";
}

function installedBindings(): Binding[] {
  const oxfmt = installedVersions("@oxfmt/binding-linux-x64-gnu").map(({ version, directory }) => ({
    tag: `oxfmt_v${version}`,
    crate: "oxfmt" as const,
    installed: NodePath.join(directory, "oxfmt.linux-x64-gnu.node"),
    cached: NodePath.join(cacheDir, `oxfmt-${version}.node`),
  }));
  const parser = installedVersions("@oxc-parser/binding-linux-x64-gnu")
    .map(({ version, directory }) => ({
      tag: `crates_v${version}`,
      crate: "oxc_parser_napi" as const,
      installed: NodePath.join(directory, "parser.linux-x64-gnu.node"),
      cached: NodePath.join(cacheDir, `oxc-parser-${version}.node`),
    }))
    .filter(({ installed }) => parserCrashes(installed));
  const effects = installedVersions("@effect/tsgo-linux-x64");
  const oxlint = installedVersions("@oxlint/binding-linux-x64-gnu").flatMap(
    ({ version, directory }) => {
      const published = {
        tag: `oxlint_v${version}`,
        crate: "oxlint" as const,
        installed: NodePath.join(directory, "oxlint.linux-x64-gnu.node"),
        cached: NodePath.join(cacheDir, `oxlint-${version}.node`),
      };
      // `effect-tsgo vp check` loads its own patched Oxlint in place of the published one.
      const patched = effects.map((effect) => ({
        ...published,
        effectVersion: effect.version,
        installed: NodePath.join(
          effect.directory,
          `artifacts/oxlint/${version}/oxlint.linux-x64-gnu.node`,
        ),
        cached: NodePath.join(cacheDir, `oxlint-${version}-effect-${effect.version}.node`),
      }));
      return [published, ...patched.filter(({ installed }) => NodeFS.existsSync(installed))];
    },
  );
  return [...oxfmt, ...parser, ...oxlint];
}

/** Renames a copy into place: the installed file is a hard link into pnpm's shared store. */
function replaceFile(source: string, target: string) {
  const copy = `${target}.${process.pid}.tmp`;
  NodeFS.copyFileSync(source, copy);
  NodeFS.renameSync(copy, target);
}

function link() {
  for (const { installed, cached } of installedBindings()) {
    const name = NodePath.basename(cached, ".node");
    if (NodeFS.existsSync(cached)) {
      replaceFile(cached, installed);
      console.log(`Using the non-AVX2 build of ${name}.`);
    } else {
      console.warn(
        `This CPU has no AVX2, so ${name} will crash with exit code 132. Run: vp run oxc:build`,
      );
    }
  }
}

/** Follows Effect's own release build: apply its patches, then generate one Oxlint rule per Effect rule. */
function addEffectRules(
  effect: string,
  oxc: string,
  run: (cwd: string, command: string, args: ReadonlyArray<string>) => void,
) {
  const commit = NodeChildProcess.execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: oxc,
    encoding: "utf8",
  }).trim();
  const versioned = NodePath.join(effect, `_patches/oxlint-${commit}`);
  const patches = NodeFS.existsSync(versioned)
    ? versioned
    : NodePath.join(effect, "_patches/oxlint");
  for (const patch of NodeFS.readdirSync(patches).sort()) {
    if (patch.endsWith(".patch")) run(oxc, "git", ["apply", NodePath.join(patches, patch)]);
  }
  // Our installed packages run the generator, which saves installing Effect's whole workspace.
  NodeFS.symlinkSync(NodePath.join(store, "node_modules"), NodePath.join(effect, "node_modules"));
  run(effect, process.execPath, ["_tools/repoctl/src/main.ts", "codegen", "oxlint"]);
}

function compile({ tag, crate, effectVersion, cached }: Binding) {
  // These would replace generic x86-64 and Oxc's own linker settings.
  const { RUSTFLAGS: _rustflags, CARGO_ENCODED_RUSTFLAGS: _encoded, ...inherited } = process.env;
  const env = {
    ...inherited,
    // Full LTO needs far more time and memory for little gain here.
    CARGO_PROFILE_RELEASE_LTO: "thin",
    CARGO_PROFILE_RELEASE_CODEGEN_UNITS: "16",
  };
  const workspace = NodeFS.mkdtempSync(NodePath.join(cacheDir, "build-"));
  const run = (cwd: string, command: string, args: ReadonlyArray<string>) =>
    NodeChildProcess.execFileSync(command, args, { cwd, env, stdio: "inherit" });
  const clone = (repository: string, tag: string, target: string) => {
    const url = `https://github.com/${repository}.git`;
    const options = ["-c", "advice.detachedHead=false", "clone", "--depth=1", `--branch=${tag}`];
    run(workspace, "git", [...options, url, target]);
  };
  try {
    const effect = NodePath.join(workspace, "effect-tsgo");
    if (effectVersion) clone("Effect-TS/tsgo", `@effect/tsgo@${effectVersion}`, effect);
    // The Effect rule generator expects Oxlint's source here.
    const oxc = NodePath.join(effect, "oxlint");
    if (effectVersion) NodeFS.rmSync(oxc, { recursive: true, force: true });
    clone("oxc-project/oxc", tag, oxc);
    if (effectVersion) addEffectRules(effect, oxc, run);
    run(oxc, "cargo", ["build", "--locked", "--release", "--lib", `--package=${crate}`]);
    const library = NodePath.join(oxc, `target/release/lib${crate}.so`);
    run(oxc, process.execPath, ["-e", "process.dlopen({ exports: {} }, process.argv[1])", library]);
    replaceFile(library, cached);
  } finally {
    NodeFS.rmSync(workspace, { recursive: true, force: true });
  }
}

function build() {
  const bindings = installedBindings();
  if (bindings.length === 0) throw new Error("Nothing to build is installed. Run: vp i");
  NodeFS.mkdirSync(cacheDir, { recursive: true });
  for (const binding of bindings) {
    if (!NodeFS.existsSync(binding.cached)) compile(binding);
  }
  link();
}

const command = process.argv[2];
if (command !== "build" && command !== "link") {
  throw new Error("Usage: node scripts/baseline-oxc.ts <build|link>");
}
if (needsBaseline()) {
  if (command === "build") build();
  else link();
} else if (command === "build") {
  console.log("This CPU runs the published binaries. Nothing to build.");
}
