import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compileSource, evaluateScene } from "../src/core.js";

// Real generated lessons. Engine changes must keep them compiling and, unless a
// change is intentional (then run `vitest -u`), produce identical frames.
const dir = join(import.meta.dirname, "corpus");
const files = readdirSync(dir).filter(name => name.endsWith(".js")).sort();
const round = (_: string, value: unknown) => typeof value === "number" ? Math.round(value * 1e4) / 1e4 : value;

describe("generated scene corpus", () => {
  it.each(files)("%s compiles and evaluates deterministically", async name => {
    const scene = await compileSource(readFileSync(join(dir, name), "utf8"), {}, { executionLimitMs: 5000 });
    expect(scene.duration).toBeGreaterThan(0);
    const hash = createHash("sha256");
    for (let i = 0; i <= 12; i++) hash.update(JSON.stringify(evaluateScene(scene, scene.duration * i / 12), round));
    expect(hash.digest("hex").slice(0, 16)).toMatchSnapshot();
  }, 30_000);
});
