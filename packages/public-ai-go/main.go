package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

const rel = "packages/public-ai-sync/bin/install-public-ai.sh"

func main() {
	launcher, ok := findLauncher()
	if !ok {
		fmt.Fprintln(os.Stderr, "public-ai-install: set PUBLIC_AI_DIR to a checkout of this pack")
		os.Exit(1)
	}
	cmd := exec.Command("bash", launcher, consumerArg())
	cmd.Stdin = os.Stdin
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		exitFrom(err)
	}
}

func consumerArg() string {
	if len(os.Args) > 1 {
		return os.Args[1]
	}
	wd, err := os.Getwd()
	if err != nil {
		os.Exit(1)
	}
	return wd
}

func findLauncher() (string, bool) {
	if hit, ok := fromEnv(); ok {
		return hit, true
	}
	return walkFrom(entryDir())
}

func fromEnv() (string, bool) {
	dir := os.Getenv("PUBLIC_AI_DIR")
	if dir == "" {
		return "", false
	}
	hit := filepath.Join(dir, rel)
	if st, err := os.Stat(hit); err == nil && !st.IsDir() {
		return hit, true
	}
	return "", false
}

func entryDir() string {
	_, file, _, ok := runtime.Caller(0)
	if ok {
		return filepath.Dir(file)
	}
	wd, err := os.Getwd()
	if err != nil {
		return "."
	}
	return wd
}

func walkFrom(start string) (string, bool) {
	cur := start
	for {
		hit := filepath.Join(cur, rel)
		if st, err := os.Stat(hit); err == nil && !st.IsDir() {
			return hit, true
		}
		parent := filepath.Dir(cur)
		if parent == cur {
			return "", false
		}
		cur = parent
	}
}

func exitFrom(err error) {
	if x, ok := err.(*exec.ExitError); ok {
		os.Exit(x.ExitCode())
	}
	os.Exit(1)
}
