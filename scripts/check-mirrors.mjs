// Run before releasing the public CLI and the hosted skill together.
import { fileURLToPath } from "node:url";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const companion = new URL("../4o2/", root);
const skill = "skills/4o2-connect/SKILL.md";
const cli = "packages/4o2-cli";

function compare(mismatches, local, remote = local) {
  if (!readFileSync(new URL(local, root)).equals(readFileSync(new URL(remote, companion)))) {
    mismatches.push(local);
  }
}

function compareTree(mismatches, dir) {
  const entries = base => new Map(readdirSync(new URL(dir, base), { withFileTypes: true })
    .map(entry => [entry.name, entry.isDirectory()]));
  const left = entries(root), right = entries(companion);
  for (const name of new Set([...left.keys(), ...right.keys()])) {
    const path = dir + "/" + name;
    if (left.get(name) !== right.get(name)) mismatches.push(path);
    else if (left.get(name)) compareTree(mismatches, path);
    else compare(mismatches, path);
  }
}

export function mirrorDifferences() {
  const mismatches = [];
  compare(mismatches, skill, "workers/edge-app/public/.well-known/" + skill);
  compareTree(mismatches, cli);
  return mismatches;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const mismatches = mirrorDifferences();
  if (mismatches.length) {
    console.error("Release mirrors differ\n" + mismatches.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("The hosted skill and CLI package match byte for byte.");
  }
}
