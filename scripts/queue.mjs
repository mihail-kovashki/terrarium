/**
 * The merge queue, run by .github/workflows/queue.yml. docs/QUEUE.md says how to use it.
 *
 *   node scripts/queue.mjs pick      finds the pull request whose turn it is
 *   node scripts/queue.mjs finish    merges it, or says on it why not
 *
 * Whatever it doesn't expect ends it, and leaves main alone.
 *
 * With DRY=1 it only says what it would change, so that it can be tried from
 * any computer where `gh` is signed in.
 */
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const REPO = process.env.GITHUB_REPOSITORY ?? "mihail-kovashki/terrarium";
const LABEL = "queued";
const TRIAL_BRANCH = "queue/trial";
const { DRY } = process.env;

function api(path, { method = "GET", ...fields } = {}) {
  const given = Object.entries(fields).flatMap(([name, value]) => ["-f", `${name}=${value}`]);
  const text = execFileSync("gh", ["api", `repos/${REPO}/${path}`, "-X", method, ...given], { encoding: "utf8", maxBuffer: 1e8 });
  return text ? JSON.parse(text) : undefined;
}
function change(what, path, fields) {
  console.log(what);
  if (!DRY) api(path, fields);
}
/** All pages of a list. */
function all(path) {
  const found = [];
  for (let page = 1; ; page++) {
    const more = api(`${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
    found.push(...more);
    if (more.length < 100) return found;
  }
}

const git = (...given) => execFileSync("git", given, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const isQueued = ({ labels }) => labels.some(({ name }) => name === LABEL);
/** Takes it out of the queue and says why. Putting the label back puts it at the end. */
function putBack(number, why) {
  change(`#${number} leaves the queue`, `issues/${number}/labels/${LABEL}`, { method: "DELETE" });
  change(`#${number}: ${why}`, `issues/${number}/comments`, { method: "POST", body: `${why}\n\nPut the label \`${LABEL}\` back once that is done.` });
}

/** When it got the label last. */
function queuedAt(number) {
  const times = all(`issues/${number}/events`).filter(({ event, label }) => event === "labeled" && label.name === LABEL);
  return times.at(-1)?.created_at ?? "";
}

/** Merges it into main as it is now, without touching either. Gives nothing when there is a conflict. */
function tryOut({ number, title, head }, main) {
  git("fetch", "origin", head.sha);
  let tree;
  try {
    [tree] = git("merge-tree", "--write-tree", main, head.sha).split("\n");
  } catch (error) {
    if (error.status === 1) return undefined;
    throw error;
  }
  const by = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"];
  return git(...by, "commit-tree", tree, "-p", main, "-p", head.sha, "-m", `Merge pull request #${number} from ${head.label.replace(":", "/")}`, "-m", title);
}

/** Whether it has passed its own checks with all of main in it, so that they need not run again. */
function isChecked({ head }, main) {
  if (git("merge-base", main, head.sha) !== main) return false;
  const runs = api(`commits/${head.sha}/check-runs?per_page=100`).check_runs;
  if (!runs.some(({ name }) => name === "what")) return false;
  // The single checks are only listed once `what` has decided on them, so the whole run has to be over.
  const suites = api(`commits/${head.sha}/check-suites?per_page=100`).check_suites.filter(({ app }) => app.slug === "github-actions");
  return suites.length > 0 && suites.every(({ status, conclusion }) => status === "completed" && conclusion === "success");
}

function pick() {
  const waiting = all("pulls?state=open&base=main")
    // Only branches of this repository. Nobody else's code is run here.
    .filter((pull) => isQueued(pull) && !pull.draft && pull.head.repo?.full_name === REPO)
    .map(({ number }) => ({ number, since: queuedAt(number) }))
    .sort((a, b) => a.since.localeCompare(b.since) || a.number - b.number);
  console.log(`In the queue: ${waiting.map(({ number }) => `#${number}`).join(", ") || "nothing"}`);
  const main = git("rev-parse", "origin/main");
  for (const { number } of waiting) {
    if (all(`pulls/${number}/files`).some(({ filename }) => filename.startsWith(".github/"))) {
      putBack(number, "This changes what runs on GitHub, so somebody has to look at it and merge it by hand.");
      continue;
    }
    const pull = api(`pulls/${number}`);
    const trial = tryOut(pull, main);
    if (!trial) {
      putBack(number, "This has a conflict with main. Please merge main in and solve it.");
      continue;
    }
    const checked = isChecked(pull, main);
    console.log(`It is the turn of #${number}${checked ? ", and its checks have passed already" : ""}`);
    if (!DRY) git("push", "--force", "origin", `${trial}:refs/heads/${TRIAL_BRANCH}`);
    const told = { number, head: pull.head.sha, trial, checked: checked || "" };
    for (const [name, value] of Object.entries(told)) if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
    return;
  }
}

function finish() {
  const { NUMBER: number, HEAD, TRIAL, PASSED, CANCELLED, RUN } = process.env;
  // Somebody stopped it by hand, so it stays stopped until somebody starts it.
  if (CANCELLED === "true") return console.log("The checks were stopped, and the queue with them");
  const pull = api(`pulls/${number}`);
  if (pull.state !== "open" || !isQueued(pull)) console.log(`#${number} is no longer in the queue`);
  else if (pull.head.sha !== HEAD) console.log(`#${number} has changed meanwhile, so it is checked again`);
  else if (PASSED !== "true") putBack(number, `Together with main, this does not pass the checks: ${RUN}`);
  else {
    // Exactly what was checked becomes main. If main has moved meanwhile, this is refused.
    try {
      if (!DRY) git("push", "origin", `${TRIAL}:refs/heads/main`);
      change(`#${number} is merged`, `issues/${number}/labels/${LABEL}`, { method: "DELETE" });
    } catch (error) {
      if (/fetch first|non-fast-forward/.test(error.stderr)) console.log("Main has moved meanwhile, so this is checked again");
      else putBack(number, `GitHub refused to merge this: ${RUN}`);
    }
  }
  // What a workflow does with its own token starts no other workflow, except when it asks for one.
  change("On to the next", "actions/workflows/queue.yml/dispatches", { method: "POST", ref: "main" });
}

({ pick, finish })[process.argv[2]]();
