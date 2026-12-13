import test from "node:test";
import assert from "node:assert/strict";

import { parseVectorSet, VectorError } from "../src/vectors.ts";

test("rejects malformed json", () => {
  assert.throws(() => parseVectorSet("{oops"), VectorError);
});

test("rejects empty vector lists", () => {
  assert.throws(() => parseVectorSet('{"vectors":[]}'), /must not be empty/);
});

test("rejects blank ids", () => {
  assert.throws(() => parseVectorSet('{"vectors":[{"id":"  ","values":[1]}]}'), /non-empty string/);
});

test("rejects nested values", () => {
  assert.throws(() => parseVectorSet('{"vectors":[{"id":"a","values":[[1]]}]}'), /finite number/);
});
