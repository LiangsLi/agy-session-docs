import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

export const DEFAULT_EXCLUDE_PATTERNS = Object.freeze([
  // Repository metadata & governance docs
  'README*',
  'CONTRIBUTING*',
  'CONTRIBUTOR*',
  'CHANGELOG*',
  'HISTORY*',
  'RELEASES*',
  'LICENSE*',
  'COPYING*',
  'NOTICE*',
  'SECURITY*',
  'CODE_OF_CONDUCT*',
  'SUPPORT*',
  'GOVERNANCE*',
  'MAINTAINERS*',
  'AUTHORS*',
  'PULL_REQUEST_TEMPLATE*',
  'ISSUE_TEMPLATE*',
  // AI coding agent instructions, rules & skills
  'SKILL.md',
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'CODEX.md',
  'CURSOR.md',
  'COPILOT.md',
  '.github/*',
]);

export const DEFAULT_FEISHU_PROMPT =
  '请读取本地文档 {path}，将其完整内容转换为格式规范、排版清晰的飞书云文档（Docx）。请保留原有的标题层级、列表、表格、代码块、加粗与引用等格式，不要遗漏正文内容；创建完成后直接返回飞书文档链接。';

export const DEFAULT_PREFS = Object.freeze({
  defaultTypePreset: 'markdown',
  customExtensions: ['.md', '.mdx', '.markdown', '.html', '.htm'],
  defaultGitFilter: 'all',
  defaultSourceFilter: 'generated',
  excludeMetaFiles: true,
  excludePatterns: [...DEFAULT_EXCLUDE_PATTERNS],
  includeBrainArtifacts: true,
  showMissingFiles: false,
  sortBy: 'recent',
  lang: 'auto',
  feishuActionLabel: '转飞书',
  feishuPromptTemplate: DEFAULT_FEISHU_PROMPT,
  feishuModel: 'flash',
  feishuAutoOpenChat: true,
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

export function normalizeExcludePatterns(input) {
  if (input === undefined || input === null) {
    return [...DEFAULT_EXCLUDE_PATTERNS];
  }
  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[\r\n,;]+/)
      : [];

  const normalized = [];
  const seen = new Set();
  for (const raw of rawList) {
    if (typeof raw !== 'string') continue;
    const pat = raw.trim();
    if (!pat || pat.startsWith('#') || pat.length > 120) continue;
    const key = pat.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(pat);
    }
  }
  return normalized;
}

/**
 * Matches a file against wildcard patterns (case-insensitive).
 * - Patterns without `/` match against the file's basename (e.g. `README*`, `SKILL.md`).
 * - Patterns containing `/` match against the normalized path / display path (e.g. `.github/*`, `docs/archive/*`).
 */
export function matchesExcludePattern(file, patterns) {
  if (!file || !Array.isArray(patterns) || patterns.length === 0) return false;
  const name = String(file.name || '').toLowerCase();
  const displayPath = [file.displayDir, file.name]
    .filter((s) => s && s !== '.')
    .join('/')
    .replace(/\\/g, '/')
    .toLowerCase();
  const fullPath = String(file.path || '').replace(/\\/g, '/').toLowerCase();

  for (const rawPat of patterns) {
    if (typeof rawPat !== 'string' || !rawPat.trim()) continue;
    const pat = rawPat.trim().replace(/\\/g, '/').toLowerCase();
    const escaped = pat
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*');

    if (pat.includes('/')) {
      const re = new RegExp(`(?:^|/)${escaped}$`);
      if (re.test(displayPath) || re.test(fullPath)) return true;
    } else {
      const re = new RegExp(`^${escaped}$`);
      if (re.test(name)) return true;
    }
  }
  return false;
}

/**
 * Renders a user-configurable prompt template with `{path}`, `{name}`, `{dir}` placeholders.
 * If the template omits `{path}`, appends the target file path so the agent always has it.
 */
export function renderPromptTemplate(template, filePath) {
  const absPath = String(filePath || '').trim();
  const fileName = basename(absPath);
  const fileDir = dirname(absPath);
  const baseTpl =
    typeof template === 'string' && template.trim()
      ? template.trim()
      : DEFAULT_FEISHU_PROMPT;

  const hasPathPlaceholder = /\{path\}/i.test(baseTpl);
  const rendered = baseTpl
    .replace(/\{path\}/gi, absPath)
    .replace(/\{name\}/gi, fileName)
    .replace(/\{dir\}/gi, fileDir);

  if (!hasPathPlaceholder && absPath) {
    return `${rendered}\n\n目标文档路径：${absPath}`;
  }
  return rendered;
}

function sanitizeModel(raw) {
  if (typeof raw !== 'string') return DEFAULT_PREFS.feishuModel;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 80) return DEFAULT_PREFS.feishuModel;
  if (!/^[a-zA-Z0-9._:/-]+$/.test(trimmed)) return DEFAULT_PREFS.feishuModel;
  return trimmed;
}

export function sanitizePrefs(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const label =
    typeof src.feishuActionLabel === 'string' && src.feishuActionLabel.trim()
      ? src.feishuActionLabel.trim().slice(0, 24)
      : DEFAULT_PREFS.feishuActionLabel;
  const promptTpl =
    typeof src.feishuPromptTemplate === 'string' && src.feishuPromptTemplate.trim()
      ? src.feishuPromptTemplate.trim().slice(0, 4000)
      : DEFAULT_PREFS.feishuPromptTemplate;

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
    excludeMetaFiles:
      typeof src.excludeMetaFiles === 'boolean'
        ? src.excludeMetaFiles
        : DEFAULT_PREFS.excludeMetaFiles,
    excludePatterns: normalizeExcludePatterns(src.excludePatterns),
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
    feishuActionLabel: label,
    feishuPromptTemplate: promptTpl,
    feishuModel: sanitizeModel(src.feishuModel),
    feishuAutoOpenChat:
      typeof src.feishuAutoOpenChat === 'boolean'
        ? src.feishuAutoOpenChat
        : DEFAULT_PREFS.feishuAutoOpenChat,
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
