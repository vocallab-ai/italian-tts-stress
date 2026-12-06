#!/usr/bin/env python
"""
Publish this dataset to the Hugging Face Hub.

The Hub copy is assembled from this repo, never edited in place on the Hub, so the
two cannot drift: the card is huggingface/README.md and the tables are data/*.csv.
Run it again after changing either and the Hub catches up.

The CSVs sit at the ROOT of the Hub repo rather than under data/, because the
`configs:` block in the card names them by bare filename.

    pip install huggingface_hub
    hf auth login                      # or: set HF_TOKEN
    python scripts/push-to-hf.py --dry-run
    python scripts/push-to-hf.py
"""
import argparse
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# The GitHub org is vocallab-ai; the Hugging Face namespace is vocallab.
# They are not the same string and the mismatch fails as a 404 on an org
# that does not exist.
REPO_ID = "vocallab/italian-tts-stress"

# (source in this repo, name on the Hub)
FILES = [
    ("huggingface/README.md", "README.md"),
    ("data/stress-lexicon.csv", "stress-lexicon.csv"),
    ("data/measurements.csv", "measurements.csv"),
    ("data/excluded-homographs.csv", "excluded-homographs.csv"),
    ("data/excluded-dual-stress.csv", "excluded-dual-stress.csv"),
    ("data/ia-rules.json", "ia-rules.json"),
    ("LICENSE", "LICENSE"),
]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="stage and validate, upload nothing")
    ap.add_argument("--repo-id", default=REPO_ID)
    args = ap.parse_args()

    missing = [src for src, _ in FILES if not (ROOT / src).exists()]
    if missing:
        print("missing source file(s):\n  " + "\n  ".join(missing), file=sys.stderr)
        return 1

    # The card's front matter must parse, and its configs must name files we ship,
    # or the dataset viewer fails on the Hub with a far less obvious message.
    card = (ROOT / "huggingface/README.md").read_text(encoding="utf-8")
    if not card.startswith("---"):
        print("huggingface/README.md has no YAML front matter", file=sys.stderr)
        return 1
    front = card.split("---", 2)[1]
    shipped = {dest for _, dest in FILES}
    declared = [
        line.split("data_files:", 1)[1].strip()
        for line in front.splitlines()
        if "data_files:" in line
    ]
    unknown = [d for d in declared if d not in shipped]
    if unknown:
        print("card declares data_files that are not uploaded: " + ", ".join(unknown), file=sys.stderr)
        return 1
    print(f"card declares {len(declared)} data file(s), all present")

    staging = Path(tempfile.mkdtemp(prefix="hf-italian-stress-"))
    try:
        for src, dest in FILES:
            shutil.copy2(ROOT / src, staging / dest)
        total = sum(f.stat().st_size for f in staging.iterdir())
        print(f"staged {len(FILES)} file(s), {total / 1024:.1f} KiB, in {staging}")

        if args.dry_run:
            for f in sorted(staging.iterdir()):
                print(f"  {f.name}  ({f.stat().st_size} B)")
            print("\ndry run — nothing uploaded")
            return 0

        from huggingface_hub import HfApi

        api = HfApi()
        who = api.whoami()
        print(f"authenticated as {who.get('name')}")

        api.create_repo(args.repo_id, repo_type="dataset", exist_ok=True)
        api.upload_folder(
            folder_path=str(staging),
            repo_id=args.repo_id,
            repo_type="dataset",
            commit_message="Italian lexical stress lexicon: 808 forms, rules, and the measurements behind them",
        )
        print(f"published: https://huggingface.co/datasets/{args.repo_id}")
        return 0
    finally:
        shutil.rmtree(staging, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
