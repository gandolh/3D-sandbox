import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { downloadScript, heavyScript, type ScriptAsset } from "../download-script.ts";

const script = readFileSync(fileURLToPath(new URL("../../assets-src/download.sh", import.meta.url)), "utf8");

const helper = script.slice(script.indexOf("fetch_one() {"), script.indexOf("\n}\n") + 3);

let dir: string;
let source: string;
const BODY = "x".repeat(4096);

beforeAll(() => {
  if (!/^fetch_one\(\) \{/.test(helper)) throw new Error("download.sh no longer holds the fetch_one() helper");
  dir = mkdtempSync(join(tmpdir(), "solstice-dl-"));
  source = join(dir, "source.bin");
  writeFileSync(source, BODY);
});

const run = (target: string, want: number): { ok: boolean; err: string } => {
  try {
    const err = execFileSync(
      "bash",
      ["-c", `set -euo pipefail\n${helper}\nfetch_one "file://${source}" "${target}" ${want} 2>&1`],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
    return { ok: true, err };
  } catch (error) {
    const e = error as { stdout?: string; stderr?: string };
    return { ok: false, err: String(e.stdout ?? "") + String(e.stderr ?? "") };
  }
};

describe("fetch_one", () => {
  it("downloads a file that is not there", () => {
    const target = join(dir, "fresh.bin");
    expect(run(target, BODY.length).ok).toBe(true);
    expect(readFileSync(target, "utf8")).toBe(BODY);
  });

  it("leaves a complete file alone", () => {
    const target = join(dir, "already.bin");
    writeFileSync(target, BODY);
    const before = statSync(target).mtimeMs;
    expect(run(target, BODY.length).ok).toBe(true);
    expect(statSync(target).mtimeMs).toBe(before);
  });

  it("refetches a file that is the wrong length", () => {
    const target = join(dir, "truncated.bin");
    writeFileSync(target, BODY.slice(0, 1000));
    const result = run(target, BODY.length);
    expect(result.ok).toBe(true);
    expect(result.err).toMatch(/refetching/);
    expect(readFileSync(target, "utf8")).toBe(BODY);
  });

  it("refetches something implausibly small for any asset", () => {
    const target = join(dir, "errorpage.bin");
    writeFileSync(target, "<html>404</html>");
    const result = run(target, 0);
    expect(result.ok).toBe(true);
    expect(result.err).toMatch(/suspiciously small/);
    expect(readFileSync(target, "utf8")).toBe(BODY);
  });

  it("refuses to install a download that arrives the wrong length", () => {
    const target = join(dir, "mismatch.bin");
    const result = run(target, BODY.length + 1);
    expect(result.ok).toBe(false);
    expect(result.err).toMatch(/expected/);
    expect(existsSync(target)).toBe(false);
    expect(existsSync(`${target}.part`)).toBe(false);
  });

  it("ignores a stale .part from an interrupted run", () => {
    const target = join(dir, "resumed.bin");
    writeFileSync(`${target}.part`, "half");
    expect(run(target, BODY.length).ok).toBe(true);
    expect(readFileSync(target, "utf8")).toBe(BODY);
  });
});

describe("the generated scripts", () => {
  it("route every download through the helper", () => {
    for (const name of ["download.sh", "download-heavy.sh"]) {
      const text = readFileSync(fileURLToPath(new URL(`../../assets-src/${name}`, import.meta.url)), "utf8");
      const direct = text
        .split("\n")
        .filter((line) => line.includes("curl") && !line.startsWith('  curl -fsSL -o "$target.part"'));
      expect(direct, name).toEqual([]);
    }
  });

  it("quotes a real size for every fetched asset", () => {
    const md = readFileSync(fileURLToPath(new URL("../../assets-src/DOWNLOADS.md", import.meta.url)), "utf8");
    expect(md).not.toMatch(/\| — \|/);
    expect(md).not.toMatch(/size unknown/);
  });
});

describe("a hostile slug in the generated scripts", () => {
  const PAYLOADS = ["x\n$(touch pwned-newline) #", 'x"; touch pwned-double; "', "x'; touch pwned-single; '"];
  const MARKERS = ["pwned-newline", "pwned-double", "pwned-single"];

  const execute = (name: string, text: string): string => {
    const where = mkdtempSync(join(tmpdir(), "solstice-dl-hostile-"));
    writeFileSync(join(where, name), text);
    execFileSync("bash", ["-c", `unzip() { return 0; }; export -f unzip; bash ${name}`], {
      cwd: where,
      stdio: ["ignore", "pipe", "pipe"],
    });
    return where;
  };

  const asset = (slug: string, target: string): ScriptAsset => ({
    source: "ambientcg",
    slug,
    downloads: [{ url: `file://${source}`, target, bytes: BODY.length }],
  });

  it("keeps an unresolved one inside its comment", () => {
    const missing = PAYLOADS.map((slug) => ({ source: "ambientcg", slug, downloads: [], note: "not found" }));
    const text = downloadScript([], missing, [], () => "");
    expect(text.split("\n").filter((l) => l.startsWith("# UNRESOLVED"))).toHaveLength(PAYLOADS.length);
    const where = execute("download.sh", text);
    for (const marker of MARKERS) expect(existsSync(join(where, marker)), marker).toBe(false);
  });

  it("keeps a fetched one inside its quotes", () => {
    const fetchable = PAYLOADS.map((slug, i) => asset(slug, `${slug}_${i}.zip`));
    const where = execute(
      "download.sh",
      downloadScript(fetchable, [], [], () => ""),
    );
    for (const marker of MARKERS) expect(existsSync(join(where, marker)), marker).toBe(false);
  });

  it("keeps a heavy one inside its quotes and its comment", () => {
    const heavy = PAYLOADS.map((slug, i) => asset(slug, `textures/${slug}_${i}.jpg`));
    const where = execute(
      "download-heavy.sh",
      heavyScript(heavy, () => "1 MB"),
    );
    for (const marker of MARKERS) expect(existsSync(join(where, marker)), marker).toBe(false);
    const skipped = execute(
      "download.sh",
      downloadScript([], [], heavy, () => "1 MB"),
    );
    for (const marker of MARKERS) expect(existsSync(join(skipped, marker)), marker).toBe(false);
  });

  it("quotes so that the real file still lands where the slug says", () => {
    const slug = 'it\'s a "slug"';
    const where = execute(
      "download.sh",
      downloadScript([asset(slug, "map.jpg")], [], [], () => ""),
    );
    expect(readFileSync(join(where, "ambientcg", slug, "map.jpg"), "utf8")).toBe(BODY);
  });
});
