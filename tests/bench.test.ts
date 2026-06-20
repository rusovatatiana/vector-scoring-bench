import test from "node:test";
import assert from "node:assert/strict";

import {
  cosine,
  l2Norm,
  parseVectorSet,
  rankScores,
  scoreAll,
  VectorError
} from "../src/vectors.ts";
import { createRandom, formatReport, percentile, runBench } from "../src/bench.ts";
import { parseArgs } from "../src/cli.ts";

const SAMPLE = JSON.stringify({
  vectors: [
    { id: "alpha", values: [1, 0, 0] },
    { id: "beta", values: [0, 1, 0] },
    { id: "gamma", values: [0.5, 0.5, 0] }
  ]
});

test("parses a vector set and records the dimension", () => {
  const set = parseVectorSet(SAMPLE);
  assert.equal(set.dimension, 3);
  assert.equal(set.vectors.length, 3);
  assert.equal(set.vectors[2].id, "gamma");
});

test("rejects duplicate ids", () => {
  const raw = JSON.stringify({ vectors: [{ id: "a", values: [1] }, { id: "a", values: [2] }] });
  assert.throws(() => parseVectorSet(raw), VectorError);
});

test("rejects mixed dimensions", () => {
  const raw = JSON.stringify({ vectors: [{ id: "a", values: [1, 2] }, { id: "b", values: [1] }] });
  assert.throws(() => parseVectorSet(raw), /dimension/);
});

test("rejects non finite values", () => {
  assert.throws(() => parseVectorSet('{"vectors":[{"id":"a","values":[1,null]}]}'), /finite/);
});

test("cosine handles orthogonal and zero vectors", () => {
  assert.equal(cosine([1, 0], [0, 1]), 0);
  assert.equal(cosine([0, 0], [1, 1]), 0);
  assert.ok(Math.abs(cosine([1, 1], [1, 1]) - 1) < 1e-12);
});

test("l2Norm matches the hypotenuse", () => {
  assert.equal(l2Norm([3, 4]), 5);
});

test("rankScores breaks ties by id", () => {
  const ranked = rankScores(
    [{ id: "b", score: 0.5 }, { id: "a", score: 0.5 }, { id: "c", score: 0.9 }],
    2
  );
  assert.deepEqual(ranked.map((entry) => entry.id), ["c", "a"]);
});

test("scoreAll keeps input order before ranking", () => {
  const set = parseVectorSet(SAMPLE);
  const scores = scoreAll([1, 0, 0], set.vectors);
  assert.deepEqual(scores.map((entry) => entry.id), ["alpha", "beta", "gamma"]);
});

test("percentile interpolates between neighbours", () => {
  const sorted = [1, 2, 3, 4];
  assert.equal(percentile(sorted, 0.5), 2.5);
  assert.equal(percentile(sorted, 0), 1);
  assert.equal(percentile(sorted, 1), 4);
});

test("createRandom is deterministic per seed", () => {
  const first = createRandom(42);
  const second = createRandom(42);
  assert.equal(first(), second());
  assert.notEqual(createRandom(1)(), createRandom(2)());
});

test("runBench reports ordered percentiles", () => {
  const set = parseVectorSet(SAMPLE);
  const result = runBench(set, { iters: 25, top: 2, seed: 11 });
  assert.equal(result.iters, 25);
  assert.equal(result.vectors, 3);
  assert.ok(result.min <= result.p50);
  assert.ok(result.p50 <= result.p95);
  assert.ok(result.p95 <= result.p99);
  assert.ok(result.p99 <= result.max);
});

test("runBench rejects bad iteration counts", () => {
  const set = parseVectorSet(SAMPLE);
  assert.throws(() => runBench(set, { iters: 0, top: 1, seed: 1 }), /iters/);
});

test("formatReport includes the p95 line", () => {
  const set = parseVectorSet(SAMPLE);
  const text = formatReport(runBench(set, { iters: 5, top: 1, seed: 3 }));
  assert.match(text, /p95/);
});

test("parseArgs reads flags and rejects unknown ones", () => {
  const options = parseArgs(["vectors.json", "--iters", "20", "--json"]);
  assert.equal(options.iters, 20);
  assert.equal(options.json, true);
  assert.throws(() => parseArgs(["vectors.json", "--bogus"]), /unknown flag/);
  assert.throws(() => parseArgs([]), /usage/);
});
