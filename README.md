# vector-scoring-bench

Brute-force cosine scoring over a small vector set, timed per query so p95 drift
shows up as the set grows. No index, no dependencies.

```sh
git clone https://github.com/rusovatatiana/vector-scoring-bench
node --experimental-strip-types src/cli.ts vectors.json --iters 200
```

Vectors file:

```json
{"vectors":[{"id":"a","values":[0.2,0.9,0.1]},{"id":"b","values":[0.7,0.1,0.4]}]}
```

Output:

```
vectors   2 x 3
p95       0.041 ms
checksum  1.9213
```

`npm test` runs the node test runner.
