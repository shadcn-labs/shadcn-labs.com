import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Undefined when a shallow clone's cut-off commit would stand in for older history.
export const gitLastModified = (
  files: string[],
  cwd = process.cwd()
): string | undefined => {
  const git = (args: string[]) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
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
    const shallowFile = path.resolve(
      cwd,
      git(["rev-parse", "--git-path", "shallow"])
    );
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
