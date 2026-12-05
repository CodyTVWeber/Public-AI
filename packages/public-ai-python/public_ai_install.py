import os
import sys

REL = os.path.join("packages", "public-ai-sync", "bin", "install-public-ai.sh")


def main():
    launcher = found_launcher()
    if launcher is None:
        sys.stderr.write(
            "public-ai-install: set PUBLIC_AI_DIR to a checkout of this pack\n"
        )
        sys.exit(1)
    consumer = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
    os.execvp("bash", ["bash", launcher, consumer])


def found_launcher():
    env_dir = os.environ.get("PUBLIC_AI_DIR")
    if env_dir:
        hit = os.path.join(env_dir, REL)
        if os.path.isfile(hit):
            return hit
    return walk_from(os.path.dirname(os.path.abspath(__file__)))


def walk_from(start):
    cur = start
    while True:
        hit = os.path.join(cur, REL)
        if os.path.isfile(hit):
            return hit
        parent = os.path.dirname(cur)
        if parent == cur:
            return None
        cur = parent


if __name__ == "__main__":
    main()
