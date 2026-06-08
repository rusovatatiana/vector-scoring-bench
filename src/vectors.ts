export type Vector = {
  id: string;
  values: number[];
};

export type VectorSet = {
  dimension: number;
  vectors: Vector[];
};

export type Score = {
  id: string;
  score: number;
};

export class VectorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VectorError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readValues(input: unknown, label: string): number[] {
  if (!Array.isArray(input)) {
    throw new VectorError(`${label}: values must be an array`);
  }
  if (input.length === 0) {
    throw new VectorError(`${label}: values must not be empty`);
  }
  const out: number[] = [];
  for (let i = 0; i < input.length; i += 1) {
    const value = input[i];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new VectorError(`${label}: value at index ${i} is not a finite number`);
    }
    out.push(value);
  }
  return out;
}

export function parseVectorSet(raw: string): VectorSet {
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "invalid JSON";
    throw new VectorError(`could not parse vectors: ${detail}`);
  }
  if (!isRecord(decoded)) {
    throw new VectorError("top level must be an object");
  }
  if (!Array.isArray(decoded.vectors)) {
    throw new VectorError("vectors must be an array");
  }
  if (decoded.vectors.length === 0) {
    throw new VectorError("vectors must not be empty");
  }
  const seen = new Set<string>();
  const vectors: Vector[] = [];
  let dimension = -1;
  for (let i = 0; i < decoded.vectors.length; i += 1) {
    const entry = decoded.vectors[i];
    if (!isRecord(entry)) {
      throw new VectorError(`vectors[${i}] must be an object`);
    }
    if (typeof entry.id !== "string" || entry.id.trim() === "") {
      throw new VectorError(`vectors[${i}].id must be a non-empty string`);
    }
    const id = entry.id.trim();
    if (seen.has(id)) {
      throw new VectorError(`duplicate vector id: ${id}`);
    }
    seen.add(id);
    const values = readValues(entry.values, `vectors[${i}]`);
    if (dimension === -1) {
      dimension = values.length;
    } else if (values.length !== dimension) {
      throw new VectorError(`vectors[${i}] has dimension ${values.length}, expected ${dimension}`);
    }
    vectors.push({ id, values });
  }
  return { dimension, vectors };
}

export function l2Norm(values: number[]): number {
  let sum = 0;
  for (const value of values) {
    sum += value * value;
  }
  return Math.sqrt(sum);
}

export function cosine(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new VectorError(`dimension mismatch: ${a.length} vs ${b.length}`);
  }
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (na === 0 || nb === 0) {
    return 0;
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export function rankScores(scores: Score[], limit: number): Score[] {
  if (limit <= 0) {
    throw new VectorError("limit must be positive");
  }
  const copy = scores.slice();
  copy.sort((left, right) => {
    if (right.score !== left.score) {
      return right.score - left.score;
    }
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
  return copy.slice(0, limit);
}

export function scoreAll(query: number[], vectors: Vector[]): Score[] {
  const scores: Score[] = [];
  for (const vector of vectors) {
    scores.push({ id: vector.id, score: cosine(query, vector.values) });
  }
  return scores;
}
