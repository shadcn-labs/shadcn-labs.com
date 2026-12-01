import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const git = (args: string[]) =>
  execFileSync("git", args, {
    encoding: "utf-8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();

/**
 * Date of the latest commit touching any of `files` (repository-relative),
 * as an ISO timestamp. `undefined` when history cannot tell: no git, no
 * commit, or a shallow clone whose cut-off commit stands in for older history.
 */
export const gitLastModified = (files: string[]): string | undefined => {
  try {
    const [hash, date] = git([
      "log",
      "-1",
      "--format=%H %cI",
      "--",
      ...files,
    ]).split(" ");
    if (!(hash && date)) {
      return undefined;
    }
    const shallowFile = git(["rev-parse", "--git-path", "shallow"]);
    if (
      existsSync(shallowFile) &&
      readFileSync(shallowFile, "utf-8").includes(hash)
    ) {
      return undefined;
    }
    return new Date(date).toISOString();
  } catch {
    return undefined;
  }
};
