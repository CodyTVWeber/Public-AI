use std::env;
use std::path::{Path, PathBuf};
use std::process::{exit, Command, ExitStatus};

const REL: &str = "packages/public-ai-sync/bin/install-public-ai.sh";

fn main() {
    let Some(launcher) = find_launcher() else {
        eprintln!("public-ai-install: set PUBLIC_AI_DIR to a checkout of this pack");
        exit(1);
    };
    match run_launcher(&launcher) {
        Ok(s) => exit(s.code().unwrap_or(1)),
        Err(_) => exit(1),
    }
}

fn run_launcher(launcher: &Path) -> std::io::Result<ExitStatus> {
    let mut cmd = Command::new("bash");
    cmd.arg(launcher);
    cmd.arg(consumer_arg());
    cmd.status()
}

fn consumer_arg() -> String {
    env::args().nth(1).unwrap_or_else(cwd_string)
}

fn cwd_string() -> String {
    match env::current_dir() {
        Ok(p) => path_string(p),
        Err(_) => ".".into(),
    }
}

fn path_string(p: PathBuf) -> String {
    p.to_string_lossy().into_owned()
}

fn find_launcher() -> Option<PathBuf> {
    from_env().or_else(from_manifest)
}

fn from_env() -> Option<PathBuf> {
    let dir = env::var_os("PUBLIC_AI_DIR")?;
    let hit = Path::new(&dir).join(REL);
    hit.is_file().then_some(hit)
}

fn from_manifest() -> Option<PathBuf> {
    walk_from(PathBuf::from(env!("CARGO_MANIFEST_DIR")))
}

fn walk_from(start: PathBuf) -> Option<PathBuf> {
    let mut cur = start;
    loop {
        let hit = cur.join(REL);
        if hit.is_file() {
            return Some(hit);
        }
        if !cur.pop() {
            return None;
        }
    }
}
