import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { parseVectorSet, VectorError } from "./vectors.ts";
import { formatReport, runBench } from "./bench.ts";

type CliOptions = {
  file: string;
  iters: number;
  top: number;
  seed: number;
  json: boolean;
};

const USAGE = "usage: vbench <vectors.json> [--iters N] [--top K] [--seed S] [--json]";

function nextValue(argv: string[], index: number, flag: string): string {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("--")) {
    throw new VectorError(`${flag} needs a value`);
  }
  return value;
}

function parsePositiveInt(raw: string, flag: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new VectorError(`${flag} must be a positive integer`);
  }
  return value;
}

export function parseArgs(argv: string[]): CliOptions {
  const positional: string[] = [];
  let iters = 200;
  let top = 5;
  let seed = 7;
  let json = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--iters") {
      iters = parsePositiveInt(nextValue(argv, i, arg), arg);
      i += 1;
    } else if (arg === "--top") {
      top = parsePositiveInt(nextValue(argv, i, arg), arg);
      i += 1;
    } else if (arg === "--seed") {
      seed = parsePositiveInt(nextValue(argv, i, arg), arg);
      i += 1;
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--help" || arg === "-h") {
      throw new VectorError(USAGE);
    } else if (arg.startsWith("--")) {
      throw new VectorError(`unknown flag: ${arg}`);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) {
    throw new VectorError(USAGE);
  }
  return { file: positional[0], iters, top, seed, json };
}

export function main(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return 2;
  }
  try {
    const raw = readFileSync(options.file, "utf8");
    const set = parseVectorSet(raw);
    const result = runBench(set, { iters: options.iters, top: options.top, seed: options.seed });
    if (options.json) {
      process.stdout.write(`${JSON.stringify(result)}\n`);
    } else {
      process.stdout.write(`${formatReport(result)}\n`);
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`vbench: ${message}\n`);
    return 1;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  process.exitCode = main(process.argv.slice(2));
}
