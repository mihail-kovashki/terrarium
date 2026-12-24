/**
 * The merge queue, run by .github/workflows/queue.yml. docs/QUEUE.md says how to use it.
 *
 *   node scripts/queue.mjs pick      finds the pull requests whose turn it is
 *   node scripts/queue.mjs finish    merges them, or says why not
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
/** So many are checked together. When they don't pass, it goes on with half as many, up to the last of them. */
const TOGETHER = 4;
/** Its newest commit says up to which pull request that is, and how many are checked together until then. */
const FEWER_BRANCH = "queue/fewer";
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
const BOT = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"];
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

/** How many are checked together now. After some did not pass, fewer, to find out which one it was, for as long as the last of them waits. */
function howMany(waiting) {
  try {
    git("fetch", "origin", `refs/heads/${FEWER_BRANCH}`);
  } catch {
    return TOGETHER;
  }
  const [last, many] = git("log", "-1", "--format=%s", "FETCH_HEAD").split(" ").map(Number);
  return waiting.some(({ number }) => number === last) ? many : TOGETHER;
}

/** Merges it into main as it is now, or into what would become main, without touching either. Gives nothing when there is a conflict. */
function tryOut({ number, title, head }, main) {
  git("fetch", "origin", head.sha);
  let tree;
  try {
    [tree] = git("merge-tree", "--write-tree", main, head.sha).split("\n");
  } catch (error) {
    if (error.status === 1) return undefined;
    throw error;
  }
  return git(...BOT, "commit-tree", tree, "-p", main, "-p", head.sha, "-m", `Merge pull request #${number} from ${head.label.replace(":", "/")}`, "-m", title);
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
  const isForHand = (number) => all(`pulls/${number}/files`).some(({ filename }) => filename.startsWith(".github/"));
  const most = howMany(waiting);
  const taken = [];
  let trial = main;
  let checked = false;
  for (const { number } of waiting) {
    const isFirst = taken.length === 0;
    if (isForHand(number)) {
      if (isFirst) putBack(number, "This changes what runs on GitHub, so somebody has to look at it and merge it by hand.");
      continue;
    }
    const pull = api(`pulls/${number}`);
    const next = tryOut(pull, trial);
    if (!next) {
      // What only conflicts with the others here gets its turn once they are in.
      if (isFirst) putBack(number, "This has a conflict with main. Please merge main in and solve it.");
      continue;
    }
    trial = next;
    taken.push({ number, head: pull.head.sha });
    checked = isFirst && isChecked(pull, main);
    if (checked || taken.length >= most) break;
  }
  if (taken.length === 0) return;
  // The checks look at what the newest commit changes, so for several that has to be all of it.
  if (taken.length > 1) trial = git(...BOT, "commit-tree", `${trial}^{tree}`, "-p", main, "-p", trial, "-m", `Merge ${taken.map(({ number }) => `#${number}`).join(", ")} together`);
  console.log(`It is the turn of ${taken.map(({ number }) => `#${number}`).join(", ")}${checked ? ", and its checks have passed already" : ""}`);
  if (!DRY) git("push", "--force", "origin", `${trial}:refs/heads/${TRIAL_BRANCH}`);
  const told = { number: taken.map(({ number }) => number).join(" "), head: taken.map(({ head }) => head).join(" "), trial, checked: checked || "" };
  for (const [name, value] of Object.entries(told)) if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
}

function finish() {
  const { NUMBER, HEAD, TRIAL, PASSED, CANCELLED, RUN } = process.env;
  // Somebody stopped it by hand, so it stays stopped until somebody starts it.
  if (CANCELLED === "true") return console.log("The checks were stopped, and the queue with them");
  const numbers = NUMBER.split(" ");
  const heads = HEAD.split(" ");
  const names = numbers.map((number) => `#${number}`).join(", ");
  const pulls = numbers.map((number) => api(`pulls/${number}`));
  const isIn = (pull) => pull.state === "open" && isQueued(pull);
  const isNewer = (pull, i) => pull.head.sha !== heads[i];
  /** Whether nothing that was checked has been taken back since. */
  const onlyAdds = (pull, i) => api(`compare/${heads[i]}...${pull.head.sha}`).status === "ahead";
  const changed = pulls.filter((pull, i) => !isIn(pull) || (isNewer(pull, i) && !(numbers.length > 1 && PASSED === "true" && onlyAdds(pull, i))));
  if (changed.length > 0) console.log(`${changed.map(({ number }) => `#${number}`).join(", ")} changed or left the queue meanwhile, so ${names} are looked at again`);
  else if (PASSED !== "true") {
    if (numbers.length === 1) putBack(numbers[0], `Together with main, this does not pass the checks: ${RUN}`);
    else {
      const fewer = Math.floor(numbers.length / 2);
      console.log(`${names} do not pass together, so it goes on with ${fewer} at a time`);
      const note = git(...BOT, "commit-tree", `${TRIAL}^{tree}`, "-p", TRIAL, "-m", `${numbers.at(-1)} ${fewer}`);
      if (!DRY) git("push", "--force", "origin", `${note}:refs/heads/${FEWER_BRANCH}`);
    }
  } else {
    // Exactly what was checked becomes main. If main has moved meanwhile, this is refused.
    try {
      if (!DRY) git("push", "origin", `${TRIAL}:refs/heads/main`);
      // What was added to one of several meanwhile keeps its place, and goes in with the next.
      pulls.forEach((pull, i) => {
        if (isNewer(pull, i)) console.log(`#${pull.number} is merged as it was checked, and what is new in it stays in the queue`);
        else change(`#${pull.number} is merged`, `issues/${pull.number}/labels/${LABEL}`, { method: "DELETE" });
      });
    } catch (error) {
      if (/fetch first|non-fast-forward/.test(error.stderr)) console.log("Main has moved meanwhile, so this is checked again");
      else for (const number of numbers) putBack(number, `GitHub refused to merge this: ${RUN}`);
    }
  }
  // What a workflow does with its own token starts no other workflow, except when it asks for one.
  change("On to the next", "actions/workflows/queue.yml/dispatches", { method: "POST", ref: "main" });
}

({ pick, finish })[process.argv[2]]();
