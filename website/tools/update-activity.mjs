// Refreshes src/data/activity.json, the commit counts behind the home page towers.
// Counts non-merge commits per month (by author date) on each project's default
// branch, for the 12 months ending with the current month.
// Needs git and an internet connection. Run from the website folder:
//   node tools/update-activity.mjs
// then rebuild with: node build.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OWNER = "NathanNeurotic";
// Each tower row, and the repositories that feed it. RiptOPL's C++ main line and
// its legacy C edition share history, so shared commits are counted once.
const ROWS = [
  ["RiptOPL", ["RiptOPL", "Open-PS2-Loader"]],
  ["Launchstation", ["Launchstation"]],
  ["POPSLoader", ["POPSLoader"]],
  ["PS2-Servers", ["PS2-Servers"]],
  ["launcHER", ["launcHER"]],
  ["Simple Media System", ["Simple-Media-System"]],
];

const now = new Date();
const months = [];
for (let k = 11; k >= 0; k--) {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1));
  months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
}
const since = `${months[0]}-01`;
const untilDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
const until = untilDate.toISOString().slice(0, 10);
const shallowSince = new Date(Date.parse(since) - 7 * 864e5).toISOString().slice(0, 10);

const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const work = mkdtempSync(join(tmpdir(), "nn-activity-"));
const projects = [];
try {
  for (const [name, repos] of ROWS) {
    const seen = new Map();
    for (const repo of repos) {
      const dir = join(work, repo);
      git("clone", "--quiet", "--no-checkout", "--filter=tree:0", `--shallow-since=${shallowSince}`, `https://github.com/${OWNER}/${repo}`, dir);
      const log = git("-C", dir, "log", "--no-merges", `--since=${since}`, `--until=${until}`, "--format=%H %as", "HEAD");
      for (const line of log.split("\n")) {
        const [hash, date] = line.trim().split(" ");
        if (hash) seen.set(hash, date.slice(0, 7));
      }
      console.log(`read ${repo}`);
    }
    const counts = months.map((m) => [...seen.values()].filter((v) => v === m).length);
    projects.push({ name, counts });
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

const data = {
  window: [months[0], months[months.length - 1]],
  months,
  note: "Non-merge commits per month on each project's default branch, by author date. RiptOPL combines the C++ main line and the legacy C edition, counting shared commits once.",
  projects,
};
writeFileSync(join(root, "src", "data", "activity.json"), JSON.stringify(data, null, 1) + "\n");
for (const p of projects) console.log(p.name.padEnd(20), p.counts.join(" "));
