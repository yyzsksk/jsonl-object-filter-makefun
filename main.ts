// JSONL object filter: keep, byte for byte, each LF-delimited line that
// parses as a single JSON value whose top level is an object.
//
// The grader places one file in /input (<id>.in) and expects the answer in
// /output/<id>.out. A line ends at LF (0x0A) and nowhere else: a CR stays
// part of its line, a final line without LF still counts, and a file that
// ends with LF has no extra line after it. Kept lines are written as their
// original bytes plus one LF; when nothing passes (including an empty
// input) the output file is still written, empty.

import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

// The sandbox mounts /input and /output; the local process driver passes
// the same two directories through the environment instead.
const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const inputName = readdirSync(inputDir).find((name) => name.endsWith(".in"));
if (inputName === undefined) {
  // No input file: still leave an (empty) answer rather than crash.
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(outputDir + "/answer.out", Buffer.alloc(0));
} else {
  const data: Buffer = readFileSync(inputDir + "/" + inputName);
  const kept: Buffer[] = [];
  let keptBytes = 0;
  const LF = Buffer.from([0x0a]);

  let start = 0;
  while (start < data.length) {
    let end = data.indexOf(0x0a, start);
    if (end === -1) end = data.length;

    // Fast reject: skip JSON white space (space, tab, CR; LF cannot occur
    // inside a line). Only a line whose first mark is "{" can be an object,
    // so arrays, strings, numbers, literals, blank lines and anything
    // starting with a non-JSON-space character are dropped unparsed.
    let i = start;
    while (i < end && (data[i] === 0x20 || data[i] === 0x09 || data[i] === 0x0d)) i++;

    if (i < end && data[i] === 0x7b) {
      // "{" — let JSON.parse judge the whole line by the RFC 8259 grammar:
      // duplicate keys, __proto__, 1e400, escaped lone surrogates and deep
      // nesting pass; trailing commas, raw control characters in strings,
      // bad escapes, a second value, or junk after the object all throw.
      let value: unknown;
      try {
        value = JSON.parse(data.toString("utf8", start, end));
      } catch {
        value = undefined;
      }
      if (typeof value === "object" && value !== null && !Array.isArray(value)) {
        kept.push(data.subarray(start, end), LF);
        keptBytes += end - start + 1;
      }
    }

    start = end + 1;
  }

  mkdirSync(outputDir, { recursive: true });
  const outputName = inputName.slice(0, -".in".length) + ".out";
  writeFileSync(outputDir + "/" + outputName, Buffer.concat(kept, keptBytes));
}
