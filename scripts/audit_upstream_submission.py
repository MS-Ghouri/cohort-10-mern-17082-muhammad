"""Read-only path/history audit. Run from the development checkout before upstream PRs."""
import argparse
import fnmatch
import json
from pathlib import Path, PurePosixPath
import subprocess
import sys


def git(*args):
    result = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, check=False)
    if result.returncode:
        raise RuntimeError("Git command failed: " + " ".join(args))
    return result.stdout


def names(raw):
    return {item.decode("utf-8") for item in raw.split(b"\0") if item}


def rejection(path, policy):
    p = PurePosixPath(path)
    lower_parts = [part.lower() for part in p.parts]
    if p.name.lower() in policy["denied_names"]:
        return "internal/local filename"
    if any(part in policy["denied_directories"] for part in lower_parts[:-1]):
        return "internal/generated directory"
    if p.suffix.lower() in policy["denied_extensions"]:
        return "excluded file type"
    if p.name.lower().startswith(".env") and not p.name.lower().endswith(".example"):
        return "real/local environment file"
    if not any(fnmatch.fnmatchcase(path, pattern) for pattern in policy["allowed_paths"]):
        return "path not explicitly approved"
    return None


ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--base", default="upstream/main")
parser.add_argument("--candidate", required=True)
args = parser.parse_args()
try:
    policy = json.loads((ROOT / "docs/upstream-allowlist.json").read_text(encoding="utf-8"))
    base = git("rev-parse", "--verify", args.base + "^{commit}").decode().strip()
    candidate = git("rev-parse", "--verify", args.candidate + "^{commit}").decode().strip()
    changed = names(git("diff", "--no-renames", "--name-only", "-z", base, candidate))
    history = set()
    commits = git("rev-list", base + ".." + candidate).decode().splitlines()
    for commit in commits:
        history.update(names(git("diff-tree", "--root", "-m", "--no-commit-id", "--no-renames", "--name-only", "-r", "-z", commit)))
    failures = [{"path": path, "reason": reason} for path in sorted(changed | history)
                if (reason := rejection(path, policy))]
    print(json.dumps({"base": base, "candidate": candidate,
                      "changed_paths": len(changed), "proposed_commits": len(commits),
                      "history_paths_checked": len(history), "rejected_paths": failures,
                      "scope": "path and proposed-history audit only; not release or secret validation"}, indent=2))
    sys.exit(1 if failures else 0)
except (OSError, ValueError, RuntimeError) as error:
    print("Audit could not complete: " + str(error), file=sys.stderr)
    sys.exit(2)
