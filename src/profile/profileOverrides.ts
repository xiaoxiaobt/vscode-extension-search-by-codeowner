export interface ProfileOverrideEntry {
  provider: string;
  username: string;
  name: string;
}

const providerDefaultHosts: Readonly<Record<string, string>> = {
  github: "github.com",
  gitlab: "gitlab.com",
  bitbucket: "bitbucket.org",
  gitea: "gitea.com",
};

/**
 * Parses `codeOwner.profileOverrides` entries keyed by `vcs-provider/username`.
 */
export const parseProfileOverrides = (
  raw: Readonly<Record<string, unknown>> | undefined,
): ProfileOverrideEntry[] => {
  if (!raw || typeof raw !== "object") {
    return [];
  }

  const entries: ProfileOverrideEntry[] = [];
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== "string") {
      continue;
    }

    const name = value.trim();
    if (!name) {
      continue;
    }

    const separatorIndex = key.indexOf("/");
    if (separatorIndex <= 0) {
      continue;
    }

    const provider = key.slice(0, separatorIndex).trim().toLowerCase();
    const username = normalizeUsername(key.slice(separatorIndex + 1));
    if (!provider || !username) {
      continue;
    }

    entries.push({ provider, username, name });
  }
  return entries;
};

/**
 * Resolves a configured display name override for a CODEOWNERS owner on a repository host.
 */
export const resolveOverrideName = (
  overrides: readonly ProfileOverrideEntry[],
  host: string,
  owner: string,
): string | null => {
  const normalizedHost = host.trim().toLowerCase();
  const normalizedOwner = normalizeUsername(owner);
  if (!normalizedHost || !normalizedOwner) {
    return null;
  }

  let matched: string | null = null;
  for (const entry of overrides) {
    if (
      entry.username === normalizedOwner &&
      matchesProviderHost(entry.provider, normalizedHost)
    ) {
      matched = entry.name;
    }
  }
  return matched;
};

const normalizeUsername = (value: string): string => {
  return value.trim().replace(/^@+/, "").toLowerCase();
};

const matchesProviderHost = (provider: string, host: string): boolean => {
  if (provider === host) {
    return true;
  }

  const defaultHost = providerDefaultHosts[provider];
  if (defaultHost && host === defaultHost) {
    return true;
  }

  return (
    Object.hasOwn(providerDefaultHosts, provider) &&
    host.startsWith(`${provider}.`)
  );
};
