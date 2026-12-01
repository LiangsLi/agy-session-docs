import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HOME_DIR = homedir();
const ID_RE = /^[0-9a-zA-Z_-]{8,128}$/;

const CREATE_TOOLS = new Set(['write_file', 'write_to_file', 'create_file']);
const EDIT_TOOLS = new Set([
  'edit_file',
  'replace_file_content',
  'multi_replace_file_content',
  'patch_file',
  'apply_edits',
]);
const READ_TOOLS = new Set([
  'read_file',
  'view_file',
  'view_file_outline',
  'view_code_item',
  'read_slices',
]);
const PATH_ARG_KEYS = ['Path', 'path', 'AbsolutePath', 'TargetFile', 'FilePath', 'OutputPath', 'file_path'];

const MD_LINK_FILE_RE = /\[([^\]]+)\]\(file:\/\/(\/[^)#\s]+)(?:#L(\d+)(?:-L?(\d+))?)?\)/g;
const RAW_FILE_URI_RE = /file:\/\/(\/[^\s)"'`<>#]+)(?:#L(\d+)(?:-L?(\d+))?)?/g;
const CMD_ABS_PATH_RE = /(?:^|[\s"'=><(])(\/(?:Users|home|tmp|var|opt|private|mnt)[^\s"'`<>|;&)]+\.[a-zA-Z0-9]{1,10})(?=$|[\s"'`<>|;&),:])/g;

const ACTION_PRIORITY = {
  created: 6,
  edited: 5,
  artifact: 4,
  command: 3,
  read: 2,
  mentioned: 1,
};

const GENERATED_ACTIONS = new Set(['created', 'edited', 'artifact', 'command']);
const SKIP_BRAIN_DIRS = new Set(['.system_generated', 'browser_sandbox', '.git', 'node_modules']);
const MAX_SCAN_FILES = 2000;

const transcriptCache = new Map(); // key -> { sig, records }

function unquoteArg(v) {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  return s;
}

function safeRealpath(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

export function resolveAppDataDirs(overrideAppDataDir) {
  const dirs = [];
  const pushUnique = (d) => {
    if (!d) return;
    const abs = resolve(d);
    if (!dirs.includes(abs) && (existsSync(join(abs, 'brain')) || existsSync(join(abs, 'annotations')))) {
      dirs.push(abs);
    }
  };

  if (overrideAppDataDir) {
    pushUnique(overrideAppDataDir);
    return dirs;
  }

  const execData = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (execData) {
    let cur = resolve(execData);
    for (let i = 0; i < 6; i++) {
      pushUnique(cur);
      const parent = dirname(cur);
      if (parent === cur) break;
      cur = parent;
    }
  }

  pushUnique(join(HOME_DIR, '.gemini', 'antigravity'));
  return dirs;
}

export function findBrainConvDir(conversationId, overrideAppDataDir) {
  if (!conversationId || !ID_RE.test(conversationId)) return null;
  for (const appDir of resolveAppDataDirs(overrideAppDataDir)) {
    const candidate = join(appDir, 'brain', conversationId);
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function parseWorkspaceUri(uri) {
  if (!uri || typeof uri !== 'string') return null;
  if (uri.startsWith('file://')) {
    try {
      return safeRealpath(fileURLToPath(uri));
    } catch {
      return null;
    }
  }
  if (isAbsolute(uri)) {
    return safeRealpath(uri);
  }
  return null;
}

function isSystemGeneratedPath(absPath) {
  return absPath.includes('/.system_generated/') || absPath.includes('\\.system_generated\\');
}

function buildDisplayDir(absPath, workspaceRoots, brainDir) {
  const dir = dirname(absPath);

  if (brainDir) {
    const realBrain = safeRealpath(brainDir);
    if (absPath === realBrain || absPath.startsWith(realBrain + '/')) {
      const rel = relative(realBrain, dir);
      return rel ? `artifacts/${rel}` : 'artifacts';
    }
  }

  for (const root of workspaceRoots) {
    if (absPath === root || absPath.startsWith(root + '/')) {
      const rel = relative(root, dir);
      return rel || '.';
    }
  }

  if (dir === HOME_DIR) return '~';
  if (dir.startsWith(HOME_DIR + '/')) {
    return '~/' + dir.slice(HOME_DIR.length + 1);
  }
  return dir;
}

function collectBrainArtifacts(brainDir, outMap) {
  if (!brainDir || !existsSync(brainDir)) return;

  const walk = (dir, depth = 0) => {
    if (depth > 4 || outMap.size >= MAX_SCAN_FILES) return;
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (SKIP_BRAIN_DIRS.has(ent.name) || ent.name.startsWith('.')) continue;
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(full, depth + 1);
      } else if (ent.isFile()) {
        const real = safeRealpath(full);
        outMap.set(real, true);
      }
    }
  };

  walk(brainDir, 0);
}

function parseTranscript(transcriptPath, cacheKey) {
  if (!existsSync(transcriptPath)) return [];

  let st;
  try {
    st = statSync(transcriptPath);
  } catch {
    return [];
  }

  const sig = `${st.mtimeMs}:${st.size}`;
  const cached = transcriptCache.get(cacheKey);
  if (cached && cached.sig === sig) {
    return cached.records;
  }

  const records = [];
  let raw = '';
  try {
    raw = readFileSync(transcriptPath, 'utf-8');
  } catch {
    return [];
  }

  const lines = raw.split('\n');
  let turn = 0;
  let seq = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    seq++;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }

    const createdAt = typeof obj.created_at === 'string' ? obj.created_at : '';

    if (obj.type === 'USER_INPUT') {
      turn++;
      const text = String(obj.content || '');
      for (const m of text.matchAll(RAW_FILE_URI_RE)) {
        records.push({
          rawPath: m[1],
          action: 'mentioned',
          tool: 'user_link',
          turn,
          seq,
          createdAt,
        });
      }
      continue;
    }

    if (obj.type === 'PLANNER_RESPONSE') {
      const currentTurn = Math.max(turn, 1);

      if (Array.isArray(obj.tool_calls)) {
        for (const tc of obj.tool_calls) {
          const toolName = String(tc?.name || '');
          const args = tc?.args && typeof tc.args === 'object' ? tc.args : {};

          let action = null;
          if (CREATE_TOOLS.has(toolName)) action = 'created';
          else if (EDIT_TOOLS.has(toolName)) action = 'edited';
          else if (READ_TOOLS.has(toolName)) action = 'read';

          if (action) {
            for (const key of PATH_ARG_KEYS) {
              if (!args[key]) continue;
              const p = unquoteArg(String(args[key]));
              if (p && isAbsolute(p)) {
                records.push({ rawPath: p, action, tool: toolName, turn: currentTurn, seq, createdAt });
              }
            }
          } else if (toolName === 'run_command' && typeof args.CommandLine === 'string') {
            const cmd = unquoteArg(args.CommandLine);
            for (const m of cmd.matchAll(CMD_ABS_PATH_RE)) {
              const p = m[1];
              if (p && existsSync(p)) {
                records.push({ rawPath: p, action: 'command', tool: toolName, turn: currentTurn, seq, createdAt });
              }
            }
          }
        }
      }

      const text = String(obj.content || obj.response || '');
      if (text) {
        for (const m of text.matchAll(MD_LINK_FILE_RE)) {
          records.push({
            rawPath: m[2],
            action: 'mentioned',
            tool: 'chat_link',
            turn: currentTurn,
            seq,
            createdAt,
          });
        }
        for (const m of text.matchAll(RAW_FILE_URI_RE)) {
          records.push({
            rawPath: m[1],
            action: 'mentioned',
            tool: 'chat_link',
            turn: currentTurn,
            seq,
            createdAt,
          });
        }
      }
    }
  }

  transcriptCache.set(cacheKey, { sig, records });
  return records;
}

/**
 * Scans all files touched, generated, mentioned, or stored as artifacts
 * in the given Antigravity conversation session.
 */
export function scanSessionFiles(
  conversationId,
  { workspaceUris = [], includeBrainArtifacts = true, appDataDir = null } = {}
) {
  const workspaceRoots = workspaceUris
    .map(parseWorkspaceUri)
    .filter(Boolean);

  const brainDir = findBrainConvDir(conversationId, appDataDir);
  if (!brainDir) {
    return {
      conversationId: conversationId || '',
      brainDir: null,
      workspaceRoots,
      files: [],
    };
  }

  const realBrainDir = safeRealpath(brainDir);
  const transcriptPath = join(brainDir, '.system_generated', 'logs', 'transcript.jsonl');
  const records = parseTranscript(transcriptPath, `${realBrainDir}::transcript`);

  const fileMap = new Map(); // normalizedPath -> entry

  const upsert = (rawPath, { action, tool, turn, seq, createdAt, isArtifact = false }) => {
    if (!rawPath || fileMap.size >= MAX_SCAN_FILES) return;
    let decoded = rawPath;
    try {
      decoded = decodeURIComponent(rawPath);
    } catch {
      decoded = rawPath;
    }
    if (!isAbsolute(decoded) || isSystemGeneratedPath(decoded)) return;

    const abs = safeRealpath(decoded);
    if (isSystemGeneratedPath(abs)) return;

    let exists = false;
    let size = 0;
    let mtimeMs = 0;
    try {
      const st = statSync(abs);
      if (st.isDirectory()) return;
      exists = true;
      size = st.size;
      mtimeMs = st.mtimeMs;
    } catch {
      exists = false;
    }

    const inBrain = abs === realBrainDir || abs.startsWith(realBrainDir + '/');
    const existing = fileMap.get(abs);
    if (!existing) {
      const actions = new Set([action]);
      if (isArtifact || inBrain) actions.add('artifact');
      fileMap.set(abs, {
        path: abs,
        uri: pathToFileURL(abs).href,
        name: basename(abs),
        ext: extname(abs).toLowerCase(),
        dir: dirname(abs),
        displayDir: buildDisplayDir(abs, workspaceRoots, realBrainDir),
        isArtifact: isArtifact || inBrain,
        actions,
        tools: new Set(tool ? [tool] : []),
        firstTurn: turn || 0,
        lastTurn: turn || 0,
        lastSeq: seq || 0,
        lastTouchedAt: createdAt || '',
        touchCount: 1,
        exists,
        size,
        mtimeMs,
      });
    } else {
      existing.actions.add(action);
      if (isArtifact || inBrain) {
        existing.isArtifact = true;
        existing.actions.add('artifact');
      }
      if (tool) existing.tools.add(tool);
      if (turn) {
        existing.firstTurn = existing.firstTurn ? Math.min(existing.firstTurn, turn) : turn;
        existing.lastTurn = Math.max(existing.lastTurn, turn);
      }
      if (seq >= existing.lastSeq) {
        existing.lastSeq = seq;
        if (createdAt) existing.lastTouchedAt = createdAt;
      }
      existing.touchCount += 1;
      existing.exists = exists;
      existing.size = size;
      existing.mtimeMs = mtimeMs;
    }
  };

  for (const rec of records) {
    upsert(rec.rawPath, rec);
  }

  if (includeBrainArtifacts) {
    const brainFiles = new Map();
    collectBrainArtifacts(brainDir, brainFiles);
    for (const abs of brainFiles.keys()) {
      upsert(abs, {
        action: 'artifact',
        tool: 'brain_artifact',
        turn: 0,
        seq: 0,
        createdAt: '',
        isArtifact: true,
      });
    }
  }

  const files = [...fileMap.values()].map((item) => {
    const actionList = [...item.actions].sort(
      (a, b) => (ACTION_PRIORITY[b] || 0) - (ACTION_PRIORITY[a] || 0)
    );
    const primaryAction = actionList[0] || 'mentioned';
    const isGenerated = actionList.some((a) => GENERATED_ACTIONS.has(a));
    return {
      path: item.path,
      uri: item.uri,
      name: item.name,
      ext: item.ext,
      dir: item.dir,
      displayDir: item.displayDir,
      isArtifact: item.isArtifact,
      isGenerated,
      primaryAction,
      actions: actionList,
      tools: [...item.tools],
      firstTurn: item.firstTurn,
      lastTurn: item.lastTurn,
      lastSeq: item.lastSeq,
      lastTouchedAt: item.lastTouchedAt,
      touchCount: item.touchCount,
      exists: item.exists,
      size: item.size,
      mtimeMs: item.mtimeMs,
    };
  });

  files.sort((a, b) => {
    if (b.lastSeq !== a.lastSeq) return b.lastSeq - a.lastSeq;
    return b.mtimeMs - a.mtimeMs;
  });

  return {
    conversationId,
    brainDir: realBrainDir,
    workspaceRoots,
    files,
  };
}

export function clearTranscriptCache() {
  transcriptCache.clear();
}
