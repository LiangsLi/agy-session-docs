import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

function safeRealpath(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

export function getDefaultStarsPath() {
  const dataDir =
    process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR ||
    join(homedir(), '.gemini', 'antigravity', 'sidecar_data', 'agy-session-docs', 'session-docs', 'data');
  return join(dataDir, 'stars.json');
}

function readStore(starsPath) {
  try {
    if (!existsSync(starsPath)) return {};
    const parsed = JSON.parse(readFileSync(starsPath, 'utf-8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store, starsPath) {
  mkdirSync(dirname(starsPath), { recursive: true });
  const tmpPath = `${starsPath}.${process.pid}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(store, null, 2) + '\n', 'utf-8');
  renameSync(tmpPath, starsPath);
}

/**
 * Returns valid starred file paths for a conversation.
 * Automatically removes entries whose files no longer exist on disk.
 */
export function getSessionStars(conversationId, starsPath = getDefaultStarsPath()) {
  if (!conversationId) return [];
  const store = readStore(starsPath);
  const raw = Array.isArray(store[conversationId]) ? store[conversationId] : [];
  if (raw.length === 0) return [];

  const valid = [];
  const seen = new Set();
  let changed = false;

  for (const item of raw) {
    if (typeof item !== 'string' || !item) {
      changed = true;
      continue;
    }
    if (!existsSync(item)) {
      changed = true;
      continue;
    }
    const real = safeRealpath(item);
    if (real !== item) changed = true;
    if (!seen.has(real)) {
      seen.add(real);
      valid.push(real);
    } else {
      changed = true;
    }
  }

  if (changed) {
    if (valid.length > 0) {
      store[conversationId] = valid;
    } else {
      delete store[conversationId];
    }
    try {
      writeStore(store, starsPath);
    } catch {
      // ignore persistence errors on read cleanup
    }
  }

  return valid;
}

/**
 * Toggles star state for an existing file within a conversation.
 */
export function toggleSessionStar(conversationId, filePath, starsPath = getDefaultStarsPath()) {
  if (!conversationId || !filePath) {
    return { starred: false, stars: [] };
  }

  const store = readStore(starsPath);
  const current = getSessionStars(conversationId, starsPath);
  const real = safeRealpath(filePath);
  const idx = current.indexOf(real);

  let starred = false;
  if (idx >= 0) {
    current.splice(idx, 1);
    starred = false;
  } else if (existsSync(real)) {
    current.push(real);
    starred = true;
  }

  if (current.length > 0) {
    store[conversationId] = current;
  } else {
    delete store[conversationId];
  }
  writeStore(store, starsPath);

  return { starred, stars: current };
}

/**
 * Returns all valid starred entries across all conversations from stars.json
 * without scanning any transcript logs. Automatically prunes deleted files.
 * Returns Array<{ conversationId: string, paths: string[] }>.
 */
export function getAllStarredEntries(starsPath = getDefaultStarsPath()) {
  const store = readStore(starsPath);
  const nextStore = {};
  const entries = [];
  let changed = false;

  for (const [conversationId, raw] of Object.entries(store)) {
    if (!conversationId || !Array.isArray(raw) || raw.length === 0) {
      changed = true;
      continue;
    }
    const valid = [];
    const seen = new Set();
    for (const item of raw) {
      if (typeof item !== 'string' || !item || !existsSync(item)) {
        changed = true;
        continue;
      }
      const real = safeRealpath(item);
      if (real !== item) changed = true;
      if (!seen.has(real)) {
        seen.add(real);
        valid.push(real);
      } else {
        changed = true;
      }
    }
    if (valid.length > 0) {
      nextStore[conversationId] = valid;
      entries.push({ conversationId, paths: valid });
    } else {
      changed = true;
    }
  }

  if (changed) {
    try {
      writeStore(nextStore, starsPath);
    } catch {
      // ignore cleanup write errors
    }
  }

  return entries;
}

