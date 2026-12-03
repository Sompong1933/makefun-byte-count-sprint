import * as fs from "node:fs";

// Byte Count Sprint — count every distinct byte value in the single input file.
// The harness runs one case at a time: it puts exactly one file in /input and
// expects the answer in /output/<same id>.out. stdin is closed, stdout is not
// read, so all I/O goes through those two directories.
//
// Answer format: one line per byte value that occurs, "value count", lines in
// ascending byte order, every line LF-terminated, nothing else.

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The only file in /input is this case's input.
const name = fs.readdirSync(inputDir)[0];
const id = name.endsWith(".in") ? name.slice(0, -3) : name;
const buf = fs.readFileSync(inputDir + "/" + name);
const n = buf.length;

// Four separate count tables, one per byte lane of a 32-bit word. Splitting the
// lanes keeps the four increments of one word independent, so a run of the same
// byte (for example the NUL-heavy test) does not serialize on one counter.
// Two words per loop turn: benchmarked against a naive byte loop (136 ms over
// the three large shapes), a plain four-table loop (60 ms), an eight-table
// loop (60 ms) and zero-word fast paths (65-68 ms) — the two-word unrolled
// four-table loop is fastest overall (57 ms) on random, NUL-heavy and skewed
// 15-17 MB inputs.
const c0 = new Uint32Array(256);
const c1 = new Uint32Array(256);
const c2 = new Uint32Array(256);
const c3 = new Uint32Array(256);

const words = new Uint32Array(buf.buffer, buf.byteOffset, n >> 2);
const m = words.length & ~1;
for (let i = 0; i < m; i += 2) {
  const x = words[i];
  const y = words[i + 1];
  c0[x & 255]++;
  c1[(x >>> 8) & 255]++;
  c2[(x >>> 16) & 255]++;
  c3[x >>> 24]++;
  c0[y & 255]++;
  c1[(y >>> 8) & 255]++;
  c2[(y >>> 16) & 255]++;
  c3[y >>> 24]++;
}
for (let i = m; i < words.length; i++) {
  const x = words[i];
  c0[x & 255]++;
  c1[(x >>> 8) & 255]++;
  c2[(x >>> 16) & 255]++;
  c3[x >>> 24]++;
}
// The last 0-3 bytes that do not fill a word.
for (let i = n - (n & 3); i < n; i++) c0[buf[i]]++;

// Merge the four lanes and emit only the byte values that occur.
let out = "";
for (let b = 0; b < 256; b++) {
  const t = c0[b] + c1[b] + c2[b] + c3[b];
  if (t !== 0) out += b + " " + t + "\n";
}

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(outputDir + "/" + id + ".out", out);
