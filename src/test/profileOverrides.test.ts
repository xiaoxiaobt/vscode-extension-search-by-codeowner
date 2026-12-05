import assert from "node:assert/strict";
import test from "node:test";
import {
  parseProfileOverrides,
  resolveOverrideName,
} from "../profile/profileOverrides";

test("parseProfileOverrides parses valid entries and ignores malformed ones", () => {
  const parsed = parseProfileOverrides({
    "github/userName1": " First Last ",
    "gitlab/@alice": "Alice Smith",
    "github.enterprise.com/bob": "Bob Jones",
    "github/empty": "   ",
    missingSlash: "Ignored",
    "/noProvider": "Ignored",
    "github/": "Ignored",
    "github/nonString": 123,
  });

  assert.deepEqual(parsed, [
    { provider: "github", username: "username1", name: "First Last" },
    { provider: "gitlab", username: "alice", name: "Alice Smith" },
    {
      provider: "github.enterprise.com",
      username: "bob",
      name: "Bob Jones",
    },
  ]);
});

test("resolveOverrideName matches short providers, exact hosts, and enterprise subdomains", () => {
  const overrides = parseProfileOverrides({
    "github/userName1": "First Last",
    "gitlab/alice": "Alice GitLab",
    "bitbucket/carol": "Carol Bitbucket",
    "gitea/dave": "Dave Gitea",
    "git.internal.example/eve": "Eve Internal",
  });

  assert.equal(
    resolveOverrideName(overrides, "github.com", "@UserName1"),
    "First Last",
  );
  assert.equal(
    resolveOverrideName(overrides, "github.corp.com", "@username1"),
    "First Last",
  );
  assert.equal(
    resolveOverrideName(overrides, "gitlab.com", "@alice"),
    "Alice GitLab",
  );
  assert.equal(
    resolveOverrideName(overrides, "bitbucket.org", "@carol"),
    "Carol Bitbucket",
  );
  assert.equal(
    resolveOverrideName(overrides, "gitea.com", "@dave"),
    "Dave Gitea",
  );
  assert.equal(
    resolveOverrideName(overrides, "git.internal.example", "@eve"),
    "Eve Internal",
  );
  assert.equal(
    resolveOverrideName(overrides, "gitlab.com", "@username1"),
    null,
  );
});
