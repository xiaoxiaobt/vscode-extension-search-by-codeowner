# Profile Overrides (`codeOwner.profileOverrides`) Plan

## Goal

Add an optional `codeOwner.profileOverrides` setting (`Record<string, string>`) where keys use the format `vcs-provider/username` (for example, `github/userName1`) and values are display names (for example, `First Last`). Overrides take precedence over fetched GitHub profile names and local Git commit fallbacks, and apply even when `codeOwner.fetchGitHubUserInfo` is disabled.

## Requirements

1. **VS Code setting**
   - Add `codeOwner.profileOverrides` in `package.json` as an `object` (`Record<string, string>`), default `{"github/octocat": "The Octocat"}`, scope `resource` (supporting user, workspace, and workspace-folder configuration).
   - React to `codeOwner.profileOverrides` configuration changes without requiring VS Code to restart.

2. **Key parsing and matching**
   - Parse `vcs-provider/username` keys by splitting on the first `/`, trimming whitespace, and ignoring malformed keys or empty values.
   - Tolerate an optional leading `@` on the username segment (e.g. `github/@userName1`).
   - Match `username` case-insensitively against CODEOWNERS owners (stripping leading `@`).
   - Match `vcs-provider` against the resolved repository host:
     - Exact host match (e.g. `github.com`, `github.enterprise.com`).
     - Short provider aliases: `github` (`github.com` / `github.*`), `gitlab` (`gitlab.com` / `gitlab.*`), `bitbucket` (`bitbucket.org` / `bitbucket.*`), and `gitea` (`gitea.com` / `gitea.*`).

3. **Enrichment precedence & network behavior**
   - Precedence: `codeOwner.profileOverrides` > GitHub API `profile.name` > `CommitIdentityService` email-to-name fallback.
   - Apply overrides even when `codeOwner.fetchGitHubUserInfo` is `false` (no network requests or `git log` lookups).
   - Apply overrides even when the repository host has no remote API provider (such as GitLab, Bitbucket, Gitea, or GitHub Enterprise).
   - When `codeOwner.fetchGitHubUserInfo` is `true`, skip GitHub API requests for owners that already have a matching override.

4. **Verification & docs**
   - Add unit tests for override parsing, host/provider matching, precedence, and disabled remote fetching.
   - Document `codeOwner.profileOverrides` in `README.md`.

5. **Cache management command**
   - Add a `Remove Username Mapping` (`codeOwner.removeUsernameMapping`) command under the `Search by Code Owner` category (with an icon) in `package.json` and `src/extension.ts` to clear cached username-to-name mappings stored in `ProfileCache` (`context.globalState`).
