import { execFile } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const GIT_TIMEOUT_MS = 4000;
const GIT_MAX_BUFFER = 8 * 1024 * 1024;
const ROOT_CACHE_TTL_MS = 15_000;

const dirRootCache = new Map(); // dir -> { root: string | null, ts: number }

function safeRealpath(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

async function runGit(args, cwd) {
  const { stdout } = await execFileAsync(
    'git',
    ['-c', 'core.quotePath=false', ...args],
    {
      cwd,
      timeout: GIT_TIMEOUT_MS,
      maxBuffer: GIT_MAX_BUFFER,
      windowsHide: true,
    }
  );
  return stdout;
}

async function findGitRoot(startDir) {
  const now = Date.now();
  const cached = dirRootCache.get(startDir);
  if (cached && now - cached.ts < ROOT_CACHE_TTL_MS) {
    return cached.root;
  }

  let probeDir = startDir;
  while (probeDir && !existsSync(probeDir)) {
    const parent = dirname(probeDir);
    if (parent === probeDir) break;
    probeDir = parent;
  }

  if (!probeDir || !existsSync(probeDir)) {
    dirRootCache.set(startDir, { root: null, ts: now });
    return null;
  }

  try {
    const out = await runGit(['rev-parse', '--show-toplevel'], probeDir);
    const root = out.trim() ? safeRealpath(out.trim()) : null;
    dirRootCache.set(startDir, { root, ts: now });
    return root;
  } catch {
    dirRootCache.set(startDir, { root: null, ts: now });
    return null;
  }
}

function classifyPorcelainCode(xy) {
  if (xy === '??') return { gitState: 'uncommitted', gitDetail: 'untracked' };
  if (xy === '!!') return { gitState: 'ignored', gitDetail: 'ignored' };
  const x = xy[0] || ' ';
  const y = xy[1] || ' ';
  if (x === 'D' || y === 'D') return { gitState: 'uncommitted', gitDetail: 'deleted' };
  if (x === 'A' && y === ' ') return { gitState: 'uncommitted', gitDetail: 'staged' };
  if (x === 'R' || y === 'R') return { gitState: 'uncommitted', gitDetail: 'renamed' };
  if (x !== ' ' && y === ' ') return { gitState: 'uncommitted', gitDetail: 'staged' };
  return { gitState: 'uncommitted', gitDetail: 'modified' };
}

/**
 * Parses `git status --porcelain=v1 -z --untracked-files=all` output.
 * Returns Map<realAbsPath, { gitState, gitCode, gitDetail }>.
 */
export function parsePorcelainZ(stdout, repoRoot) {
  const map = new Map();
  if (!stdout) return map;

  const tokens = stdout.split('\0');
  for (let i = 0; i < tokens.length; i++) {
    const entry = tokens[i];
    if (!entry || entry.length < 4) continue;
    const xy = entry.slice(0, 2);
    const relPath = entry.slice(3);
    const x = xy[0];
    const y = xy[1];

    // Rename or copy entries include a second NUL-terminated original path token.
    if (x === 'R' || x === 'C' || y === 'R' || y === 'C') {
      i++;
    }

    const abs = safeRealpath(resolve(repoRoot, relPath));
    const { gitState, gitDetail } = classifyPorcelainCode(xy);
    map.set(abs, { gitState, gitCode: xy.trim() || xy, gitDetail });
  }
  return map;
}

async function inspectRepo(repoRoot, fileEntries) {
  const results = new Map();
  let porcelainMap = new Map();

  try {
    const stdout = await runGit(['status', '--porcelain=v1', '-z', '--untracked-files=all'], repoRoot);
    porcelainMap = parsePorcelainZ(stdout, repoRoot);
  } catch {
    for (const item of fileEntries) {
      results.set(item.path, {
        gitState: 'non-git',
        gitCode: '',
        gitDetail: 'non-git',
        repoRoot: null,
      });
    }
    return results;
  }

  const cleanCandidates = [];
  for (const item of fileEntries) {
    const realPath = safeRealpath(item.path);
    const hit = porcelainMap.get(realPath);
    if (hit) {
      results.set(item.path, { ...hit, repoRoot });
    } else {
      cleanCandidates.push({ item, realPath });
    }
  }

  if (cleanCandidates.length > 0) {
    const trackedSet = new Set();
    const relPaths = cleanCandidates
      .map(({ realPath }) => relative(repoRoot, realPath))
      .filter((rel) => rel && !rel.startsWith('..'));

    if (relPaths.length > 0) {
      // Chunk arguments to stay comfortably below OS ARG_MAX limits.
      const CHUNK_SIZE = 200;
      for (let i = 0; i < relPaths.length; i += CHUNK_SIZE) {
        const chunk = relPaths.slice(i, i + CHUNK_SIZE);
        try {
          const out = await runGit(['ls-files', '-z', '--', ...chunk], repoRoot);
          for (const rel of out.split('\0')) {
            if (!rel) continue;
            trackedSet.add(safeRealpath(resolve(repoRoot, rel)));
          }
        } catch {
          // Ignore ls-files errors on empty/corrupted repos.
        }
      }
    }

    for (const { item, realPath } of cleanCandidates) {
      if (trackedSet.has(realPath)) {
        results.set(item.path, {
          gitState: 'committed',
          gitCode: 'clean',
          gitDetail: 'committed',
          repoRoot,
        });
      } else if (!item.exists) {
        results.set(item.path, {
          gitState: 'non-git',
          gitCode: '',
          gitDetail: 'missing',
          repoRoot,
        });
      } else {
        results.set(item.path, {
          gitState: 'ignored',
          gitCode: '!!',
          gitDetail: 'ignored',
          repoRoot,
        });
      }
    }
  }

  return results;
}

/**
 * Annotates an array of file objects with git status metadata:
 * gitState: 'uncommitted' | 'committed' | 'ignored' | 'non-git'
 * gitDetail: 'untracked' | 'modified' | 'staged' | 'deleted' | 'renamed' | 'committed' | 'ignored' | 'non-git' | 'missing'
 * gitCode: string
 * repoRoot: string | null
 */
export async function annotateGitStatus(files) {
  if (!Array.isArray(files) || files.length === 0) return [];

  const uniqueDirs = [...new Set(files.map((f) => dirname(f.path)))];
  const rootEntries = await Promise.all(
    uniqueDirs.map(async (dir) => [dir, await findGitRoot(dir)])
  );
  const dirToRoot = new Map(rootEntries);

  const byRepo = new Map(); // repoRoot -> file[]
  const nonGit = [];
  for (const file of files) {
    const repoRoot = dirToRoot.get(dirname(file.path)) || null;
    if (!repoRoot) {
      nonGit.push(file);
    } else {
      if (!byRepo.has(repoRoot)) byRepo.set(repoRoot, []);
      byRepo.get(repoRoot).push(file);
    }
  }

  const merged = new Map();
  for (const file of nonGit) {
    merged.set(file.path, {
      gitState: 'non-git',
      gitCode: '',
      gitDetail: file.isArtifact ? 'artifact' : 'non-git',
      repoRoot: null,
    });
  }

  await Promise.all(
    [...byRepo.entries()].map(async ([repoRoot, group]) => {
      const repoMap = await inspectRepo(repoRoot, group);
      for (const [k, v] of repoMap.entries()) {
        merged.set(k, v);
      }
    })
  );

  return files.map((file) => ({
    ...file,
    ...(merged.get(file.path) || {
      gitState: 'non-git',
      gitCode: '',
      gitDetail: 'non-git',
      repoRoot: null,
    }),
  }));
}

export function clearGitRootCache() {
  dirRootCache.clear();
}
