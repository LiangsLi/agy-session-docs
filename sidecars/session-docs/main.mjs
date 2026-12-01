import { execFile } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { basename, dirname, extname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

import { annotateGitStatus } from './lib/git-status.mjs';
import { DEFAULT_EXCLUDE_PATTERNS, loadPrefs, savePrefs } from './lib/prefs.mjs';
import { findBrainConvDir, resolveAppDataDirs, scanSessionFiles } from './lib/session-scanner.mjs';
import { getAllStarredEntries, getSessionStars, toggleSessionStar } from './lib/stars.mjs';

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, 'public');
const MAX_PREVIEW_BYTES = 1024 * 1024; // 1 MB

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

function readStatic(filename) {
  return readFileSync(join(PUBLIC_DIR, filename), 'utf-8');
}

function loadFallbackPreloadJs() {
  const localPreload = join(homedir(), '.gemini', 'config', 'node_modules', 'sidecar_sdk', 'preload.js');
  if (existsSync(localPreload)) {
    try {
      return readFileSync(localPreload, 'utf-8');
    } catch {
      // fall through
    }
  }
  return `(function(){
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';
  const conversationId = params.get('conversationId') || '';
  const wsParam = params.get('workspace') || '';
  const uris = wsParam ? [wsParam.startsWith('file://') ? wsParam : 'file://' + wsParam] : [];
  window.sidecar = {
    conversationId,
    fetch(url, options = {}) {
      const headers = new Headers(options.headers || {});
      headers.set('Content-Type', 'application/json');
      if (token) headers.set('X-Sidecar-Token', token);
      return fetch(url, { ...options, headers });
    },
    async getWorkspaceUris() { return uris; },
    onWorkspaceChange(fn) {
      if (typeof fn === 'function') queueMicrotask(() => fn([...uris]));
      return () => {};
    },
    ui: {
      toggleAuxPane(req) { console.log('[standalone] toggleAuxPane', req); },
      toggleConversation(convId) { console.log('[standalone] toggleConversation', convId); }
    }
  };
})();`;
}

async function revealInFileManager(absPath) {
  if (process.platform === 'darwin') {
    await execFileAsync('open', ['-R', absPath], { timeout: 5000 });
  } else if (process.platform === 'win32') {
    await execFileAsync('explorer.exe', [`/select,${absPath}`], { timeout: 5000 });
  } else {
    await execFileAsync('xdg-open', [dirname(absPath)], { timeout: 5000 });
  }
}

const HOME_DIR = homedir();

function readConversationTitle(conversationId, overrideAppDataDir) {
  if (!conversationId) return '';
  for (const appDir of resolveAppDataDirs(overrideAppDataDir)) {
    const pbtxt = join(appDir, 'annotations', `${conversationId}.pbtxt`);
    if (!existsSync(pbtxt)) continue;
    try {
      const content = readFileSync(pbtxt, 'utf-8');
      const m = /\btitle\s*:\s*"((?:\\.|[^"\\])*)"/.exec(content);
      if (m && m[1]) {
        return m[1].replace(/\\(["\\])/g, '$1');
      }
    } catch {
      // fall through
    }
  }
  return conversationId.slice(0, 8);
}

function formatStarDisplayDir(absPath, brainDir) {
  const dir = dirname(absPath);
  if (brainDir && (absPath === brainDir || absPath.startsWith(brainDir + '/'))) {
    const rel = relative(brainDir, dir);
    return rel ? `artifacts/${rel}` : 'artifacts';
  }
  if (dir === HOME_DIR) return '~';
  if (dir.startsWith(HOME_DIR + '/')) {
    return '~/' + dir.slice(HOME_DIR.length + 1);
  }
  return dir;
}

export function createHandlers({ appDataDir = null, prefsPath = undefined, starsPath = undefined } = {}) {
  const allowedFilesByConv = new Map(); // convId -> Set<absPath>

  const resolveConvId = (data, fallbackConvId = '') => {
    const raw = data?.conversationId || fallbackConvId || process.env.ANTIGRAVITY_CONVERSATION_ID || '';
    return String(raw).trim();
  };

  const getStarredFiles = async () => {
    const prefs = loadPrefs(prefsPath);
    const entries = getAllStarredEntries(starsPath);
    const rawItems = [];

    for (const { conversationId, paths } of entries) {
      const conversationTitle = readConversationTitle(conversationId, appDataDir);
      const brainDir = findBrainConvDir(conversationId, appDataDir);

      for (const absPath of paths) {
        let st;
        try {
          st = statSync(absPath);
          if (!st.isFile()) continue;
        } catch {
          continue;
        }

        const isArtifact = Boolean(brainDir && (absPath === brainDir || absPath.startsWith(brainDir + '/')));
        rawItems.push({
          path: absPath,
          uri: pathToFileURL(absPath).href,
          name: basename(absPath),
          ext: extname(absPath).toLowerCase(),
          dir: dirname(absPath),
          displayDir: formatStarDisplayDir(absPath, brainDir),
          isArtifact,
          exists: true,
          size: st.size,
          mtimeMs: st.mtimeMs,
          starred: true,
          conversationId,
          conversationTitle,
        });
      }
    }

    const annotated = await annotateGitStatus(rawItems);
    annotated.sort((a, b) => b.mtimeMs - a.mtimeMs);

    return {
      ok: true,
      files: annotated,
      prefs,
      scannedAt: Date.now(),
    };
  };

  const getSessionFiles = async (data, fallbackConvId = '') => {
    const conversationId = resolveConvId(data, fallbackConvId);
    const prefs = loadPrefs(prefsPath);

    let workspaceUris = [];
    if (Array.isArray(data?.workspaceUris)) {
      workspaceUris = data.workspaceUris;
    } else if (typeof data?.workspaceUris === 'string' && data.workspaceUris.trim()) {
      try {
        const parsed = JSON.parse(data.workspaceUris);
        if (Array.isArray(parsed)) workspaceUris = parsed;
      } catch {
        workspaceUris = [data.workspaceUris];
      }
    }

    const scan = scanSessionFiles(conversationId, {
      workspaceUris,
      includeBrainArtifacts: prefs.includeBrainArtifacts,
      appDataDir,
    });

    const annotated = await annotateGitStatus(scan.files);
    const starSet = new Set(getSessionStars(conversationId, starsPath));
    const filesWithStars = annotated.map((f) => ({
      ...f,
      starred: Boolean(f.exists && starSet.has(f.path)),
    }));

    const allowed = new Set();
    for (const f of filesWithStars) {
      allowed.add(f.path);
    }
    if (conversationId) {
      allowedFilesByConv.set(conversationId, allowed);
    }

    return {
      ok: true,
      conversationId,
      brainDir: scan.brainDir,
      workspaceRoots: scan.workspaceRoots,
      files: filesWithStars,
      prefs,
      defaultExcludePatterns: [...DEFAULT_EXCLUDE_PATTERNS],
      scannedAt: Date.now(),
    };
  };

  const isAuthorizedSessionFile = (conversationId, absPath) => {
    if (!conversationId || !absPath) return false;
    // Fast-path: already starred in this conversation (works from /starred without scanning transcripts).
    const starred = getSessionStars(conversationId, starsPath);
    if (starred.includes(absPath)) return true;
    const set = allowedFilesByConv.get(conversationId);
    if (set && set.has(absPath)) return true;
    const scan = scanSessionFiles(conversationId, { includeBrainArtifacts: true, appDataDir });
    const next = new Set(scan.files.map((f) => f.path));
    allowedFilesByConv.set(conversationId, next);
    return next.has(absPath);
  };

  const previewFile = async (data, fallbackConvId = '') => {
    const conversationId = resolveConvId(data, fallbackConvId);
    const targetPath = String(data?.path || '');
    if (!isAuthorizedSessionFile(conversationId, targetPath)) {
      return { status: 403, error: 'File is not part of the active session' };
    }
    if (!existsSync(targetPath)) {
      return { status: 404, error: 'File does not exist on disk' };
    }
    const st = statSync(targetPath);
    if (!st.isFile()) {
      return { status: 400, error: 'Target is not a regular file' };
    }
    const truncated = st.size > MAX_PREVIEW_BYTES;
    const buf = readFileSync(targetPath);
    const slice = truncated ? buf.subarray(0, MAX_PREVIEW_BYTES) : buf;
    return {
      ok: true,
      path: targetPath,
      size: st.size,
      mtimeMs: st.mtimeMs,
      truncated,
      content: slice.toString('utf-8'),
    };
  };

  const revealFile = async (data, fallbackConvId = '') => {
    const conversationId = resolveConvId(data, fallbackConvId);
    const targetPath = String(data?.path || '');
    if (!isAuthorizedSessionFile(conversationId, targetPath)) {
      return { status: 403, error: 'File is not part of the active session' };
    }
    if (!existsSync(targetPath)) {
      return { status: 404, error: 'File does not exist on disk' };
    }
    await revealInFileManager(targetPath);
    return { ok: true, path: targetPath };
  };

  const toggleStar = async (data, fallbackConvId = '') => {
    const conversationId = resolveConvId(data, fallbackConvId);
    const targetPath = String(data?.path || '');
    if (!isAuthorizedSessionFile(conversationId, targetPath)) {
      return { status: 403, error: 'File is not part of the active session' };
    }
    if (!existsSync(targetPath)) {
      // Ensure any stale star entry is cleaned up if the file was deleted.
      getSessionStars(conversationId, starsPath);
      return { status: 404, error: 'File does not exist on disk' };
    }
    const { starred, stars } = toggleSessionStar(conversationId, targetPath, starsPath);
    return { ok: true, path: targetPath, starred, stars };
  };

  return {
    getHealth: () => ({ ok: true, version: '0.4.0' }),
    getPrefs: () => ({ ok: true, prefs: loadPrefs(prefsPath), defaultExcludePatterns: [...DEFAULT_EXCLUDE_PATTERNS] }),
    updatePrefs: (data) => ({
      ok: true,
      prefs: savePrefs(data, prefsPath),
      defaultExcludePatterns: [...DEFAULT_EXCLUDE_PATTERNS],
    }),
    getSessionFiles,
    getStarredFiles,
    previewFile,
    revealFile,
    toggleStar,
  };
}

export async function startStandaloneServer({
  port = 0,
  token = '',
  appDataDir = null,
  prefsPath = undefined,
  starsPath = undefined,
} = {}) {
  const handlers = createHandlers({ appDataDir, prefsPath, starsPath });
  const preloadJs = loadFallbackPreloadJs();

  const sendJson = (res, payload, status = 200) => {
    res.writeHead(status, {
      'Content-Type': MIME_MAP['.json'],
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(payload));
  };

  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');

    if (token && url.pathname.startsWith('/api/')) {
      const provided = req.headers['x-sidecar-token'] || url.searchParams.get('token');
      if (provided !== token) {
        return sendJson(res, { error: 'unauthorized' }, 401);
      }
    }

    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/starred')) {
      res.writeHead(200, { 'Content-Type': MIME_MAP['.html'], 'Cache-Control': 'no-store' });
      res.end(readStatic('index.html'));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/app.js') {
      res.writeHead(200, { 'Content-Type': MIME_MAP['.js'], 'Cache-Control': 'no-store' });
      res.end(readStatic('app.js'));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/styles.css') {
      res.writeHead(200, { 'Content-Type': MIME_MAP['.css'], 'Cache-Control': 'no-store' });
      res.end(readStatic('styles.css'));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/preload.js') {
      res.writeHead(200, { 'Content-Type': MIME_MAP['.js'] });
      res.end(preloadJs);
      return;
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', async () => {
      try {
        const data = {};
        for (const [k, v] of url.searchParams.entries()) {
          if (k.toLowerCase() !== 'token') data[k] = v;
        }
        if (body) {
          Object.assign(data, JSON.parse(body));
        }

        if (url.pathname === '/api/health' && req.method === 'GET') {
          return sendJson(res, handlers.getHealth());
        }
        if (url.pathname === '/api/prefs' && req.method === 'GET') {
          return sendJson(res, handlers.getPrefs());
        }
        if (url.pathname === '/api/prefs' && req.method === 'POST') {
          return sendJson(res, handlers.updatePrefs(data));
        }
        if (url.pathname === '/api/session-files' && (req.method === 'GET' || req.method === 'POST')) {
          return sendJson(res, await handlers.getSessionFiles(data));
        }
        if (url.pathname === '/api/starred-files' && (req.method === 'GET' || req.method === 'POST')) {
          return sendJson(res, await handlers.getStarredFiles(data));
        }
        if (url.pathname === '/api/preview' && req.method === 'POST') {
          const result = await handlers.previewFile(data);
          return sendJson(res, result, result.status || 200);
        }
        if (url.pathname === '/api/reveal' && req.method === 'POST') {
          const result = await handlers.revealFile(data);
          return sendJson(res, result, result.status || 200);
        }
        if (url.pathname === '/api/star' && req.method === 'POST') {
          const result = await handlers.toggleStar(data);
          return sendJson(res, result, result.status || 200);
        }

        res.writeHead(404);
        res.end('Not found');
      } catch (err) {
        sendJson(res, { error: err.message || 'Internal error' }, 500);
      }
    });
  });

  await new Promise((resolvePromise) => {
    server.listen(port, '127.0.0.1', () => resolvePromise());
  });

  return {
    server,
    port: server.address().port,
    close: () => new Promise((resolvePromise) => server.close(() => resolvePromise())),
  };
}

async function startWithSidecarSdk() {
  const { SidecarApp, Response } = await import('sidecar_sdk');
  const app = new SidecarApp();
  const handlers = createHandlers();

  const jsonRes = (payload, status = 200) =>
    new Response(JSON.stringify(payload), {
      contentType: MIME_MAP['.json'],
      status,
      headers: { 'Cache-Control': 'no-store' },
    });

  const noCacheHeaders = { 'Cache-Control': 'no-store' };
  app.page('/', () => new Response(readStatic('index.html'), { contentType: MIME_MAP['.html'], headers: noCacheHeaders }));
  app.page('/starred', () => new Response(readStatic('index.html'), { contentType: MIME_MAP['.html'], headers: noCacheHeaders }));
  app.page('/app.js', () => new Response(readStatic('app.js'), { contentType: MIME_MAP['.js'], headers: noCacheHeaders }));
  app.page('/styles.css', () => new Response(readStatic('styles.css'), { contentType: MIME_MAP['.css'], headers: noCacheHeaders }));

  app.api('/api/health', () => jsonRes(handlers.getHealth()), 'GET');
  app.api(
    '/api/prefs',
    (data) => {
      if (data && data._action === 'get') {
        return jsonRes(handlers.getPrefs());
      }
      return jsonRes(handlers.updatePrefs(data));
    },
    'POST'
  );
  app.api(
    '/api/session-files',
    async (data) => jsonRes(await handlers.getSessionFiles(data, app.config.conversationId)),
    'POST'
  );
  app.api(
    '/api/starred-files',
    async (data) => jsonRes(await handlers.getStarredFiles(data)),
    'POST'
  );
  app.api(
    '/api/preview',
    async (data) => {
      const result = await handlers.previewFile(data, app.config.conversationId);
      return jsonRes(result, result.status || 200);
    },
    'POST'
  );
  app.api(
    '/api/reveal',
    async (data) => {
      const result = await handlers.revealFile(data, app.config.conversationId);
      return jsonRes(result, result.status || 200);
    },
    'POST'
  );
  app.api(
    '/api/star',
    async (data) => {
      const result = await handlers.toggleStar(data, app.config.conversationId);
      return jsonRes(result, result.status || 200);
    },
    'POST'
  );

  await app.run();
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const standaloneArg = process.argv.find((a) => a.startsWith('--standalone-port='));
  if (standaloneArg || !process.env.ANTIGRAVITY_LS_ADDRESS) {
    const port = standaloneArg
      ? Number.parseInt(standaloneArg.split('=')[1], 10) || 0
      : Number.parseInt(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || '49210', 10);
    const { port: actualPort } = await startStandaloneServer({
      port,
      token: process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN || '',
    });
    console.log(`[agy-session-docs] standalone listening on http://127.0.0.1:${actualPort}`);
  } else {
    await startWithSidecarSdk();
  }
}
