import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const DEFAULT_PREFS = Object.freeze({
  defaultTypePreset: 'markdown',
  customExtensions: ['.md', '.mdx', '.markdown', '.html', '.htm'],
  defaultGitFilter: 'all',
  defaultSourceFilter: 'all',
  includeBrainArtifacts: true,
  showMissingFiles: false,
  sortBy: 'recent',
  lang: 'auto',
});

const VALID_TYPE_PRESETS = new Set(['markdown', 'html', 'md_html', 'custom', 'all']);
const VALID_GIT_FILTERS = new Set(['all', 'uncommitted', 'committed', 'non-git']);
const VALID_SOURCE_FILTERS = new Set(['all', 'generated', 'created']);
const VALID_SORT_BY = new Set(['recent', 'turn', 'name']);
const VALID_LANGS = new Set(['auto', 'zh', 'en']);

export function normalizeExtensions(input) {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[\s,;]+/)
      : DEFAULT_PREFS.customExtensions;

  const normalized = [];
  const seen = new Set();
  for (const raw of rawList) {
    if (typeof raw !== 'string') continue;
    let ext = raw.trim().toLowerCase();
    if (!ext) continue;
    if (!ext.startsWith('.')) ext = '.' + ext;
    if (!/^\.[a-z0-9._-]{1,20}$/.test(ext)) continue;
    if (!seen.has(ext)) {
      seen.add(ext);
      normalized.push(ext);
    }
  }
  return normalized.length > 0 ? normalized : [...DEFAULT_PREFS.customExtensions];
}

export function sanitizePrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    defaultTypePreset: VALID_TYPE_PRESETS.has(src.defaultTypePreset)
      ? src.defaultTypePreset
      : DEFAULT_PREFS.defaultTypePreset,
    customExtensions: normalizeExtensions(src.customExtensions),
    defaultGitFilter: VALID_GIT_FILTERS.has(src.defaultGitFilter)
      ? src.defaultGitFilter
      : DEFAULT_PREFS.defaultGitFilter,
    defaultSourceFilter: VALID_SOURCE_FILTERS.has(src.defaultSourceFilter)
      ? src.defaultSourceFilter
      : DEFAULT_PREFS.defaultSourceFilter,
    includeBrainArtifacts:
      typeof src.includeBrainArtifacts === 'boolean'
        ? src.includeBrainArtifacts
        : DEFAULT_PREFS.includeBrainArtifacts,
    showMissingFiles:
      typeof src.showMissingFiles === 'boolean'
        ? src.showMissingFiles
        : DEFAULT_PREFS.showMissingFiles,
    sortBy: VALID_SORT_BY.has(src.sortBy) ? src.sortBy : DEFAULT_PREFS.sortBy,
    lang: VALID_LANGS.has(src.lang) ? src.lang : DEFAULT_PREFS.lang,
  };
}

export function getDefaultPrefsPath() {
  const dataDir =
    process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR ||
    join(homedir(), '.gemini', 'antigravity', 'sidecar_data', 'agy-session-docs', 'session-docs', 'data');
  return join(dataDir, 'prefs.json');
}

export function loadPrefs(prefsPath = getDefaultPrefsPath()) {
  try {
    if (!existsSync(prefsPath)) {
      return sanitizePrefs(DEFAULT_PREFS);
    }
    const raw = JSON.parse(readFileSync(prefsPath, 'utf-8'));
    return sanitizePrefs(raw);
  } catch {
    return sanitizePrefs(DEFAULT_PREFS);
  }
}

export function savePrefs(partial, prefsPath = getDefaultPrefsPath()) {
  const current = loadPrefs(prefsPath);
  const next = sanitizePrefs({ ...current, ...(partial && typeof partial === 'object' ? partial : {}) });
  const dir = dirname(prefsPath);
  mkdirSync(dir, { recursive: true });
  const tmpPath = `${prefsPath}.${process.pid}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(next, null, 2) + '\n', 'utf-8');
  renameSync(tmpPath, prefsPath);
  return next;
}
