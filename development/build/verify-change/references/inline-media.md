# Inline media on the PR/MR

Screenshots and videos prove a screen. They render inside the PR/MR body. A URL that needs a second login, or that GitHub/GitLab will not preview, is not proof.

Upload with [`verify-change_upload-evidence.mjs`](../scripts/verify-change_upload-evidence.mjs). Paste each `markdown` value into Proof. `proof-check.sh` and [`verify-change_inline-media.mjs`](../scripts/verify-change_inline-media.mjs) fail local paths and cloud-agent artifact hosts. `post-description.sh` will not post that body.

Never put `/opt/cursor/artifacts`, `file://`, relative files, `localhost` media, or `cursor.com` / `cursor.sh` artifact URLs in the body.

## Embed form

| Kind | Body |
| --- | --- |
| Image | `![alt](url)` or `<img src="url" alt="alt">` |
| Video | `![alt](url)` with a `.mp4`/`.webm` URL. GitLab also renders `<video src="url" controls></video>` |

A bare `[label](url)` is a download link, not inline.

## GitLab

Default. `POST /api/v4/projects/:id/uploads` (multipart `file`). Token `GL_TOKEN`. Host `--host`, `GL_HOST`, or origin.

The API returns project-scoped markdown `![name](/uploads/<hash>/<file>)`. Images and videos play in the MR. Nothing lands in git.

Never `glab api .../uploads -F file=@` (HTTP 400).

`.sh` Try it scripts use the same upload; link the returned URL (not a bang image).

## GitHub

GitHub has no public REST API for drag-and-drop `user-attachments`.

**Default (headless):** orphan branch `gh-evidence` via the Git Data API (`GH_TOKEN` or `GITHUB_TOKEN`). Files live at `pr-<n>/<hash>.ext` or `misc/<hash>.ext`. The product PR diff and `main` stay untouched. The script refuses `main`, `master`, `develop`, `trunk`, `gh-pages`. Never open a PR from `gh-evidence`. Never merge it.

Markdown: `![alt](https://github.com/<owner>/<repo>/raw/gh-evidence/<path>)`.

| Trade-off | Fact |
| --- | --- |
| Images | GitHub renders that raw URL inline for people who can read the repo |
| Videos | GitHub.com plays an inline player only for `user-attachments` (issue/PR drag-and-drop). A raw `.mp4` on `gh-evidence` is the mandated `![alt](url)` form; GitHub.com shows it as a link, not a player. Keep a poster screenshot inline |
| Private repo | Prefer `github.com/.../raw/...` (the image proxy uses the viewer's session). `raw.githubusercontent.com` often 404s without a token |
| Size | Git Data API caps a blob at 100 MiB. Larger: a draft release tag `gh-evidence-<pr>` and `![alt](https://github.com/<owner>/<repo>/releases/download/<tag>/<file>)` (still no video player) |
| History | The orphan branch grows. It is not `main` |

**Fallback, signed-in browser:** drag the file onto the PR description. GitHub rewrites to `https://github.com/user-attachments/assets/<uuid>`. Images and videos play. Not automatable without that session.

## Ready

Read the body back after `post-description.sh`. Every image/video kind has an inline forge URL. No local path. No cloud-agent artifact URL.
