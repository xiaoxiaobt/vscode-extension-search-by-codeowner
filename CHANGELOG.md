# Changelog

What's new in Search by Code Owner.

## Unreleased

- Add an opt-in setting to show public GitHub names beside individual code owners
- Cache unauthenticated public profile results incrementally in extension storage
- Use unambiguous local commit identities when GitHub exposes an email but no name
- Restrict profile requests to the current branch's remote, or `origin` for a local branch, when it points to public GitHub

## 0.2.7 — 2026-12-01

- Improve accessibility

## 0.2.6 — 2026-11-25

- Add more tests, fix corner cases

## 0.2.5 — 2026-11-22

- Use trusted publishing for VSCode Marketplace

## 0.2.4 — 2026-11-22

- Add tests and fix bugs for include/exclude file filters

## 0.2.3 — 2026-10-07

- Disable auto-registration of the bundled CODEOWNERS MCP server

## 0.2.2 — 2026-10-07

- Add experimental Cursor MCP server support

## 0.2.1 — 2026-10-03

- Include license in package.json
- Update README.md
- Use trusted publishing for Open VSX Marketplace

## 0.2.0 — 2026-10-03

- Add VS Code Language Model tools to list and search files assigned to a concrete CODEOWNER
- Add agent search options for case sensitivity, regular expressions, whole-word matching, and file exclusions

## 0.1.4 — 2026-08-20

- Add experimental setting `codeOwner.experimental.multiRootWorkspace` for `.code-workspace` search filters (multi-root, renamed nested folders, and a single folder whose path is a subdirectory)

## 0.1.3 — 2026-08-19

- Fix bug where filters were not applied correctly in some cases

## 0.1.2 — 2026-07-09

- Fix bug where button focus outline was not visible
- Add changelog to the extension

## 0.1.1 — 2026-02-16

- Bitbucket repositories are now supported

## 0.1.0 — 2025-12-29

- Fix the extension icon in the VS Code Marketplace

## 0.0.9 — 2025-12-29

- GitHub teams now show as separate org and team names in the owner list
- Clearer labels for "Unowned" and "Owned by all" files
- New extension icon and refreshed search panel layout

## 0.0.8 — 2025-12-27

- First release
- Add screenshot

## 0.0.7 — 2025-11-02 (Pre-release)

- Add extension icon

## 0.0.6 — 2025-09-28 (Pre-release)

- Faster search when filtering by code owner

## 0.0.4 — 2025-09-24 (Pre-release)

- Fix the size of the git-ignore toggle switch

## 0.0.3 — 2025-09-22 (Pre-release)

- Fix cases where CODEOWNERS data failed to load
- Fix the "hide gitignored files" toggle not working

## 0.0.2 — 2025-09-22 (Pre-release)

- Press Enter to pick an owner from the dropdown or start a search
- Gitignored files are excluded from search results by default

## 0.0.1 — 2025-08-17 (Pre-release)

- First pre-release
- Search files by code owner using your project's CODEOWNERS file (GitHub, GitLab, and Gitea)
- Filters are applied through VS Code's built-in search
- Refresh command to reload CODEOWNERS after changes
