import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { annotateGitStatus, clearGitRootCache } from '../sidecars/session-docs/lib/git-status.mjs';
import {
  DEFAULT_EXCLUDE_PATTERNS,
  DEFAULT_FEISHU_PROMPT,
  DEFAULT_PREFS,
  loadPrefs,
  matchesExcludePattern,
  normalizeExcludePatterns,
  normalizeExtensions,
  renderPromptTemplate,
  savePrefs,
} from '../sidecars/session-docs/lib/prefs.mjs';
import { clearTranscriptCache, scanSessionFiles } from '../sidecars/session-docs/lib/session-scanner.mjs';
import { getAllStarredEntries, getSessionStars, toggleSessionStar } from '../sidecars/session-docs/lib/stars.mjs';
import { startStandaloneServer } from '../sidecars/session-docs/main.mjs';

function makeTempDir(prefix) {
  return realpathSync(mkdtempSync(join(tmpdir(), prefix)));
}

function git(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf-8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'Test User',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'Test User',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  });
}

test('prefs: defaults to markdown + generated + excludeMetaFiles, and normalizes custom patterns', () => {
  const dir = makeTempDir('sd-prefs-');
  try {
    const prefsPath = join(dir, 'prefs.json');
    const initial = loadPrefs(prefsPath);
    assert.equal(initial.defaultTypePreset, 'markdown');
    assert.equal(initial.defaultSourceFilter, 'generated');
    assert.equal(initial.excludeMetaFiles, true);
    assert.deepEqual(initial.excludePatterns, DEFAULT_EXCLUDE_PATTERNS);
    assert.deepEqual(initial.customExtensions, DEFAULT_PREFS.customExtensions);

    assert.deepEqual(normalizeExtensions('md, HTML, .txt md .rst'), ['.md', '.html', '.txt', '.rst']);
    assert.deepEqual(normalizeExcludePatterns('README*\nSKILL.md, readme*\n# comment\n.github/*'), [
      'README*',
      'SKILL.md',
      '.github/*',
    ]);
    assert.deepEqual(normalizeExcludePatterns(''), []);

    // Verify wildcard pattern matching for common repo/agent boilerplate files
    assert.equal(matchesExcludePattern({ name: 'README.md', displayDir: '.', path: '/repo/README.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'README.zh-CN.md', displayDir: 'docs', path: '/repo/docs/README.zh-CN.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'CONTRIBUTING.md', displayDir: '.', path: '/repo/CONTRIBUTING.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'CONTRIBUTORS.md', displayDir: '.', path: '/repo/CONTRIBUTORS.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'CHANGELOG.md', displayDir: '.', path: '/repo/CHANGELOG.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'SKILL.md', displayDir: 'skills/demo', path: '/repo/skills/demo/SKILL.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'AGENTS.md', displayDir: 'rules', path: '/repo/rules/AGENTS.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'CLAUDE.md', displayDir: '.', path: '/repo/CLAUDE.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'pull_request_template.md', displayDir: '.github', path: '/repo/.github/pull_request_template.md' }, DEFAULT_EXCLUDE_PATTERNS), true);
    assert.equal(matchesExcludePattern({ name: 'bug_report.md', displayDir: '.github/ISSUE_TEMPLATE', path: '/repo/.github/ISSUE_TEMPLATE/bug_report.md' }, DEFAULT_EXCLUDE_PATTERNS), true);

    // Real working docs must NOT be excluded by default
    assert.equal(matchesExcludePattern({ name: 'architecture-design.md', displayDir: 'docs', path: '/repo/docs/architecture-design.md' }, DEFAULT_EXCLUDE_PATTERNS), false);
    assert.equal(matchesExcludePattern({ name: 'implementation_plan.md', displayDir: 'artifacts', path: '/brain/implementation_plan.md' }, DEFAULT_EXCLUDE_PATTERNS), false);

    const updated = savePrefs(
      {
        defaultTypePreset: 'md_html',
        customExtensions: 'md, html, txt',
        defaultGitFilter: 'uncommitted',
        defaultSourceFilter: 'all',
        excludeMetaFiles: false,
        excludePatterns: 'README*\ndraft-*',
      },
      prefsPath
    );
    assert.equal(updated.defaultTypePreset, 'md_html');
    assert.equal(updated.defaultGitFilter, 'uncommitted');
    assert.equal(updated.defaultSourceFilter, 'all');
    assert.equal(updated.excludeMetaFiles, false);
    assert.deepEqual(updated.excludePatterns, ['README*', 'draft-*']);
    assert.deepEqual(updated.customExtensions, ['.md', '.html', '.txt']);

    const reloaded = loadPrefs(prefsPath);
    assert.deepEqual(reloaded, updated);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scanner + git-status: tracks created/edited/read/artifacts, >40 files, and git committed vs uncommitted', async () => {
  const root = makeTempDir('sd-full-');
  try {
    clearTranscriptCache();
    clearGitRootCache();

    const repoDir = join(root, 'repo');
    const appDataDir = join(root, 'appdata');
    const convId = '11111111-2222-3333-4444-555555555555';
    const brainDir = join(appDataDir, 'brain', convId);
    const logsDir = join(brainDir, '.system_generated', 'logs');

    mkdirSync(repoDir, { recursive: true });
    mkdirSync(logsDir, { recursive: true });

    // Initialize git repository
    git(['init'], repoDir);
    writeFileSync(join(repoDir, '.gitignore'), 'ignored-note.md\n', 'utf-8');

    const committedMd = join(repoDir, 'committed-guide.md');
    const modifiedMd = join(repoDir, '设计文档 v1.md');
    const codeTs = join(repoDir, 'index.ts');
    writeFileSync(committedMd, '# Committed\n', 'utf-8');
    writeFileSync(modifiedMd, '# V1\n', 'utf-8');
    writeFileSync(codeTs, 'export const a = 1;\n', 'utf-8');

    git(['add', '.'], repoDir);
    git(['commit', '-m', 'init'], repoDir);

    // Mutate workspace to produce all git states
    writeFileSync(modifiedMd, '# V2 Modified\n', 'utf-8'); // uncommitted modified (Chinese + space)
    const untrackedHtml = join(repoDir, 'preview.html');
    writeFileSync(untrackedHtml, '<h1>Preview</h1>', 'utf-8'); // uncommitted untracked
    const stagedMd = join(repoDir, 'staged-spec.md');
    writeFileSync(stagedMd, '# Staged\n', 'utf-8');
    git(['add', 'staged-spec.md'], repoDir); // uncommitted staged
    const ignoredMd = join(repoDir, 'ignored-note.md');
    writeFileSync(ignoredMd, '# Ignored\n', 'utf-8'); // ignored

    // Brain artifact outside git
    const artifactMd = join(brainDir, 'walkthrough.md');
    writeFileSync(artifactMd, '# Walkthrough\n', 'utf-8');

    // Also generate 45 extra markdown files to verify there is no 40-file cap
    const extraDir = join(repoDir, 'notes');
    mkdirSync(extraDir, { recursive: true });
    const extraPaths = [];
    for (let i = 1; i <= 45; i++) {
      const p = join(extraDir, `doc-${String(i).padStart(2, '0')}.md`);
      writeFileSync(p, `# Doc ${i}\n`, 'utf-8');
      extraPaths.push(p);
    }

    // Build transcript.jsonl
    const steps = [
      { type: 'USER_INPUT', content: 'Create docs and inspect code', created_at: '2026-12-01T10:00:00Z' },
      {
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-01T10:00:05Z',
        content: `Updated [guide](file://${committedMd})`,
        tool_calls: [
          { name: 'read_file', args: { Path: committedMd } },
          { name: 'edit_file', args: { Path: modifiedMd } },
          { name: 'write_file', args: { Path: untrackedHtml } },
          { name: 'write_file', args: { Path: stagedMd } },
          { name: 'write_file', args: { Path: ignoredMd } },
          { name: 'edit_file', args: { Path: codeTs } },
        ],
      },
      { type: 'USER_INPUT', content: 'Generate 45 notes', created_at: '2026-12-01T10:01:00Z' },
      {
        type: 'PLANNER_RESPONSE',
        created_at: '2026-12-01T10:01:10Z',
        content: 'Done',
        tool_calls: extraPaths.map((p) => ({ name: 'write_file', args: { Path: p } })),
      },
    ];

    writeFileSync(
      join(logsDir, 'transcript.jsonl'),
      steps.map((s) => JSON.stringify(s)).join('\n') + '\n',
      'utf-8'
    );

    const scan = scanSessionFiles(convId, {
      workspaceUris: [`file://${repoDir}`],
      includeBrainArtifacts: true,
      appDataDir,
    });

    // 6 initial + 1 brain artifact + 45 extra = 52 files
    assert.equal(scan.files.length, 52);

    const annotated = await annotateGitStatus(scan.files);
    const byPath = new Map(annotated.map((f) => [f.path, f]));

    assert.equal(byPath.get(committedMd).gitState, 'committed');
    assert.equal(byPath.get(committedMd).primaryAction, 'read');
    assert.equal(byPath.get(committedMd).isGenerated, false);

    assert.equal(byPath.get(modifiedMd).gitState, 'uncommitted');
    assert.equal(byPath.get(modifiedMd).gitDetail, 'modified');
    assert.equal(byPath.get(modifiedMd).primaryAction, 'edited');
    assert.equal(byPath.get(modifiedMd).isGenerated, true);

    assert.equal(byPath.get(untrackedHtml).gitState, 'uncommitted');
    assert.equal(byPath.get(untrackedHtml).gitDetail, 'untracked');
    assert.equal(byPath.get(untrackedHtml).primaryAction, 'created');
    assert.equal(byPath.get(untrackedHtml).ext, '.html');

    assert.equal(byPath.get(stagedMd).gitState, 'uncommitted');
    assert.equal(byPath.get(stagedMd).gitDetail, 'staged');

    assert.equal(byPath.get(ignoredMd).gitState, 'ignored');

    assert.equal(byPath.get(artifactMd).gitState, 'non-git');
    assert.equal(byPath.get(artifactMd).isArtifact, true);
    assert.equal(byPath.get(artifactMd).displayDir, 'artifacts');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('http server: enforces token auth, returns session files, and blocks non-session preview reads', async () => {
  const root = makeTempDir('sd-http-');
  const token = 'secret-test-token';
  const convId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const appDataDir = join(root, 'appdata');
  const brainDir = join(appDataDir, 'brain', convId);
  const logsDir = join(brainDir, '.system_generated', 'logs');
  mkdirSync(logsDir, { recursive: true });

  const sessionDoc = join(root, 'report.md');
  const secretExternal = join(root, 'outside-session.md');
  writeFileSync(sessionDoc, '# Session Report\nHello world\n', 'utf-8');
  writeFileSync(secretExternal, '# Secret\n', 'utf-8');

  writeFileSync(
    join(logsDir, 'transcript.jsonl'),
    JSON.stringify({
      type: 'PLANNER_RESPONSE',
      tool_calls: [{ name: 'write_file', args: { Path: sessionDoc } }],
    }) + '\n',
    'utf-8'
  );

  const srv = await startStandaloneServer({
    port: 0,
    token,
    appDataDir,
    prefsPath: join(root, 'prefs.json'),
    starsPath: join(root, 'stars.json'),
  });

  try {
    const base = `http://127.0.0.1:${srv.port}`;

    // Unauthorized without token
    const unauth = await fetch(`${base}/api/session-files`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversationId: convId }),
    });
    assert.equal(unauth.status, 401);

    // Authorized session-files request
    const okRes = await fetch(`${base}/api/session-files`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': token,
      },
      body: JSON.stringify({ conversationId: convId }),
    });
    assert.equal(okRes.status, 200);
    const payload = await okRes.json();
    assert.equal(payload.files.length, 1);
    assert.equal(payload.files[0].name, 'report.md');

    // Authorized preview of session file succeeds
    const prevOk = await fetch(`${base}/api/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': token,
      },
      body: JSON.stringify({ conversationId: convId, path: sessionDoc }),
    });
    assert.equal(prevOk.status, 200);
    const prevJson = await prevOk.json();
    assert.match(prevJson.content, /Session Report/);

    // Preview of file outside session is forbidden (403)
    const prevDeny = await fetch(`${base}/api/preview`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': token,
      },
      body: JSON.stringify({ conversationId: convId, path: secretExternal }),
    });
    assert.equal(prevDeny.status, 403);

    // Star a session file and verify it persists in /api/session-files
    const starOn = await fetch(`${base}/api/star`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': token,
      },
      body: JSON.stringify({ conversationId: convId, path: sessionDoc }),
    });
    assert.equal(starOn.status, 200);
    assert.equal((await starOn.json()).starred, true);

    const afterStar = await (
      await fetch(`${base}/api/session-files`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': token,
        },
        body: JSON.stringify({ conversationId: convId }),
      })
    ).json();
    assert.equal(afterStar.files[0].starred, true);

    // Non-session file cannot be starred (403)
    const starDeny = await fetch(`${base}/api/star`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': token,
      },
      body: JSON.stringify({ conversationId: convId, path: secretExternal }),
    });
    assert.equal(starDeny.status, 403);

    // Deleting the file automatically invalidates its star on next fetch
    rmSync(sessionDoc);
    const afterDelete = await (
      await fetch(`${base}/api/session-files`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sidecar-Token': token,
        },
        body: JSON.stringify({ conversationId: convId }),
      })
    ).json();
    assert.equal(afterDelete.files[0].exists, false);
    assert.equal(afterDelete.files[0].starred, false);

    // Trying to star a deleted file returns 404
    const starDeleted = await fetch(`${base}/api/star`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidecar-Token': token,
      },
      body: JSON.stringify({ conversationId: convId, path: sessionDoc }),
    });
    assert.equal(starDeleted.status, 404);
  } finally {
    await srv.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('stars: scoped per conversation and auto-prunes deleted files', () => {
  const dir = makeTempDir('sd-stars-');
  try {
    const starsPath = join(dir, 'stars.json');
    const docA = join(dir, 'a.md');
    const docB = join(dir, 'b.md');
    writeFileSync(docA, '# A\n', 'utf-8');
    writeFileSync(docB, '# B\n', 'utf-8');

    assert.equal(toggleSessionStar('conv-1', docA, starsPath).starred, true);
    assert.equal(toggleSessionStar('conv-1', docB, starsPath).starred, true);
    assert.deepEqual(getSessionStars('conv-1', starsPath), [docA, docB]);
    assert.deepEqual(getSessionStars('conv-2', starsPath), []);

    // Delete docA on disk -> automatically pruned when queried
    rmSync(docA);
    assert.deepEqual(getSessionStars('conv-1', starsPath), [docB]);

    // Toggle docB off
    assert.equal(toggleSessionStar('conv-1', docB, starsPath).starred, false);
    assert.deepEqual(getSessionStars('conv-1', starsPath), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sidebar /starred API: loads only starred files without transcripts, resolves titles, and prunes deleted files', async () => {
  const root = makeTempDir('sd-sidebar-');
  const token = 'sidebar-token';
  const appDataDir = join(root, 'appdata');
  const annotationsDir = join(appDataDir, 'annotations');
  mkdirSync(annotationsDir, { recursive: true });

  const conv1 = '11111111-aaaa-bbbb-cccc-000000000001';
  const conv2 = '22222222-aaaa-bbbb-cccc-000000000002';
  writeFileSync(join(annotationsDir, `${conv1}.pbtxt`), 'title:"架构设计讨论"  pinned:true\n', 'utf-8');
  writeFileSync(join(annotationsDir, `${conv2}.pbtxt`), 'title:"Release Notes"\n', 'utf-8');

  const doc1 = join(root, 'design.md');
  const doc2 = join(root, 'demo.html');
  const unstarredDoc = join(root, 'secret.md');
  writeFileSync(doc1, '# Architecture\n', 'utf-8');
  writeFileSync(doc2, '<h1>Demo</h1>', 'utf-8');
  writeFileSync(unstarredDoc, '# Private\n', 'utf-8');

  const starsPath = join(root, 'stars.json');
  toggleSessionStar(conv1, doc1, starsPath);
  toggleSessionStar(conv2, doc2, starsPath);

  assert.equal(getAllStarredEntries(starsPath).length, 2);

  const srv = await startStandaloneServer({
    port: 0,
    token,
    appDataDir,
    prefsPath: join(root, 'prefs.json'),
    starsPath,
  });

  try {
    const base = `http://127.0.0.1:${srv.port}`;

    // Verify /starred page serves HTML
    const pageRes = await fetch(`${base}/starred`);
    assert.equal(pageRes.status, 200);
    assert.match(await pageRes.text(), /Session Docs/);

    // Fetch /api/starred-files (note: NO brain/transcript.jsonl exists at all!)
    const res = await fetch(`${base}/api/starred-files`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': token },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.files.length, 2);

    const byPath = new Map(data.files.map((f) => [f.path, f]));
    assert.equal(byPath.get(doc1).conversationTitle, '架构设计讨论');
    assert.equal(byPath.get(doc2).conversationTitle, 'Release Notes');

    // Previewing a starred file from /starred works without transcript
    const prevOk = await fetch(`${base}/api/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': token },
      body: JSON.stringify({ conversationId: conv1, path: doc1 }),
    });
    assert.equal(prevOk.status, 200);
    assert.match((await prevOk.json()).content, /Architecture/);

    // Previewing an unstarred external file is still rejected (403)
    const prevDeny = await fetch(`${base}/api/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': token },
      body: JSON.stringify({ conversationId: conv1, path: unstarredDoc }),
    });
    assert.equal(prevDeny.status, 403);

    // Deleting doc2 automatically removes it from /api/starred-files
    rmSync(doc2);
    const afterDel = await (
      await fetch(`${base}/api/starred-files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Sidecar-Token': token },
        body: JSON.stringify({}),
      })
    ).json();
    assert.equal(afterDel.files.length, 1);
    assert.equal(afterDel.files[0].path, doc1);
  } finally {
    await srv.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test('actions: open-default (with script guard) and convert-feishu (with customizable prompt)', async () => {
  const root = makeTempDir('sd-actions-');
  const token = 'action-token';
  const convId = '33333333-aaaa-bbbb-cccc-000000000003';
  const appDataDir = join(root, 'appdata');
  const logsDir = join(appDataDir, 'brain', convId, '.system_generated', 'logs');
  mkdirSync(logsDir, { recursive: true });

  const mdDoc = join(root, 'design-spec.md');
  const shellScript = join(root, 'deploy.sh');
  const outsideDoc = join(root, 'outside.md');
  writeFileSync(mdDoc, '# Design Spec\n', 'utf-8');
  writeFileSync(shellScript, '#!/bin/sh\necho hi\n', 'utf-8');
  writeFileSync(outsideDoc, '# Outside\n', 'utf-8');

  writeFileSync(
    join(logsDir, 'transcript.jsonl'),
    JSON.stringify({
      type: 'PLANNER_RESPONSE',
      tool_calls: [
        { name: 'write_file', args: { Path: mdDoc } },
        { name: 'write_file', args: { Path: shellScript } },
      ],
    }) + '\n',
    'utf-8'
  );

  // Unit-check template rendering
  assert.match(renderPromptTemplate(DEFAULT_FEISHU_PROMPT, mdDoc), new RegExp(mdDoc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(
    renderPromptTemplate('请把 {name} 转为飞书文档', mdDoc),
    `请把 design-spec.md 转为飞书文档\n\n目标文档路径：${mdDoc}`
  );

  const opened = [];
  const createdConvs = [];
  const srv = await startStandaloneServer({
    port: 0,
    token,
    appDataDir,
    prefsPath: join(root, 'prefs.json'),
    starsPath: join(root, 'stars.json'),
    openDefaultFn: async (p) => { opened.push(p); },
    createConversationFn: async (opts) => {
      createdConvs.push(opts);
      return { conversationId: 'new-conv-feishu-001', projectId: '' };
    },
  });

  try {
    const base = `http://127.0.0.1:${srv.port}`;
    const headers = { 'Content-Type': 'application/json', 'X-Sidecar-Token': token };

    // 1. Open valid markdown doc with system default app
    const openOk = await fetch(`${base}/api/open-default`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ conversationId: convId, path: mdDoc }),
    });
    assert.equal(openOk.status, 200);
    assert.deepEqual(opened, [mdDoc]);

    // 2. Block executable script (.sh)
    const openScript = await fetch(`${base}/api/open-default`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ conversationId: convId, path: shellScript }),
    });
    assert.equal(openScript.status, 400);

    // 3. Reject external file
    const openDeny = await fetch(`${base}/api/open-default`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ conversationId: convId, path: outsideDoc }),
    });
    assert.equal(openDeny.status, 403);

    // 4. Customize Feishu prompt & model in prefs, then invoke convert-feishu
    const prefRes = await fetch(`${base}/api/prefs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        feishuActionLabel: '同步飞书',
        feishuPromptTemplate: '转换 {name} ({path}) 到产品文件夹',
        feishuModel: 'pro',
      }),
    });
    assert.equal(prefRes.status, 200);

    const convRes = await fetch(`${base}/api/convert-feishu`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ conversationId: convId, path: mdDoc }),
    });
    assert.equal(convRes.status, 200);
    const convJson = await convRes.json();
    assert.equal(convJson.conversationId, 'new-conv-feishu-001');
    assert.equal(createdConvs.length, 1);
    assert.equal(createdConvs[0].title, '同步飞书: design-spec.md');
    assert.equal(createdConvs[0].model, 'pro');
    assert.equal(createdConvs[0].prompt, `转换 design-spec.md (${mdDoc}) 到产品文件夹`);

    // 5. Reject convert-feishu on unauthorized file
    const convDeny = await fetch(`${base}/api/convert-feishu`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ conversationId: convId, path: outsideDoc }),
    });
    assert.equal(convDeny.status, 403);
  } finally {
    await srv.close();
    rmSync(root, { recursive: true, force: true });
  }
});
