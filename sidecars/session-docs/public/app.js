(() => {
  const MD_EXTS = new Set(['.md', '.mdx', '.markdown']);
  const HTML_EXTS = new Set(['.html', '.htm']);
  const MD_HTML_EXTS = new Set([...MD_EXTS, ...HTML_EXTS]);

  const FALLBACK_EXCLUDE_PATTERNS = [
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
    'SKILL.md',
    'AGENTS.md',
    'CLAUDE.md',
    'GEMINI.md',
    'CODEX.md',
    'CURSOR.md',
    'COPILOT.md',
    '.github/*',
  ];

  const FALLBACK_FEISHU_PROMPT =
    '请读取本地文档 {path}，将其完整内容转换为格式规范、排版清晰的飞书云文档（Docx）。请保留原有的标题层级、列表、表格、代码块、加粗与引用等格式，不要遗漏正文内容；创建完成后直接返回飞书文档链接。';

  const I18N = {
    zh: {
      title: 'Session Docs',
      starredTitle: '★ 收藏文档',
      searchPlaceholder: '筛选文件名或路径... (按 / 聚焦)',
      starredSearchPlaceholder: '搜索星标文件名、路径或会话标题...',
      groupByConv: '按会话分组',
      flatList: '平铺列表',
      jumpConv: '进入会话 ↗',
      previewConvBtn: '原会话',
      starredEmptyTitle: '还没有星标收藏的文档',
      starredEmptyDesc: '在任意对话右侧打开 Session Docs，点击文档左侧 ☆ 即可收藏到这里。',
      starredPreviewPlaceholder: '点击左侧任意星标文档即可在此实时预览',
      typeMarkdown: 'Markdown',
      typeHtml: 'HTML',
      typeMdHtml: 'MD + HTML',
      typeCustom: '自定义',
      typeAll: '全部文件',
      gitAll: '全部状态',
      gitUncommitted: '未提交',
      gitCommitted: '已提交',
      gitNonGit: '非Git/产物',
      srcGenerated: '仅生成/修改',
      srcCreated: '仅新建',
      srcAll: '全部涉及',
      excludeMetaChip: '排除元文件',
      excludeMetaTooltip: '排除 README / CONTRIBUTING / CHANGELOG / SKILL.md / AGENTS.md 等常见仓库与 Agent 规则文件（可在设置中自定义）',
      starOnlyChip: '★ 收藏',
      starAdd: '收藏置顶（当前会话）',
      starRemove: '取消收藏',
      starAdded: '已收藏置顶',
      starRemoved: '已取消收藏',
      sortRecent: '最近涉及',
      sortTurn: '按轮次',
      sortName: '按文件名',
      actionCreated: '新建',
      actionEdited: '修改',
      actionArtifact: '产物',
      actionCommand: '命令产出',
      actionRead: '读取',
      actionMentioned: '提及',
      gitTagUncommitted: '未提交',
      gitTagUntracked: '未跟踪',
      gitTagModified: '已修改',
      gitTagStaged: '已暂存',
      gitTagDeleted: '已删除',
      gitTagRenamed: '重命名',
      gitTagCommitted: '已提交',
      gitTagIgnored: '已忽略',
      gitTagArtifact: '会话产物',
      gitTagNonGit: '非Git',
      turnLabel: (n) => `第 ${n} 轮`,
      btnOpen: '打开',
      btnOpenTitle: '使用系统默认应用打开',
      btnPreview: '预览',
      btnReveal: '访达',
      btnCopy: '路径',
      btnNative: '原生打开',
      btnFeishuTitle: '拉起新 Agy 会话并执行配置的转飞书提示词',
      btnFeishuBusy: '启动中...',
      modeRaw: '源码',
      modeRender: '预览',
      settingsTitle: '筛选与快捷操作设置',
      defaultTypeLabel: '默认文件类型',
      customExtLabel: '自定义扩展名（逗号或空格分隔）',
      defaultGitLabel: '默认 Git 状态筛选',
      defaultSourceLabel: '默认来源筛选',
      excludeMetaLabel: '默认排除常见非文档类元文件（README / SKILL 等）',
      excludePatternsLabel: '排除规则（支持 * 通配符，逗号或换行分隔）',
      resetExclude: '恢复默认',
      feishuSectionLabel: '转飞书文档（拉起新 Agy 会话）',
      feishuLabelField: '按钮名称',
      feishuPromptField: '提示词模板（支持 {path} / {name} / {dir}）',
      feishuModelField: '新会话模型',
      feishuAutoOpenField: '创建新会话后自动跳转过去',
      includeArtifactsLabel: '包含当前会话 Artifacts（brain 目录）',
      showMissingLabel: '显示已删除的文件记录',
      langLabel: '界面语言',
      save: '保存设置',
      saved: '设置已保存',
      copied: '已复制路径',
      revealed: '已在文件管理器中定位',
      openedDefault: (name) => `已用系统默认应用打开 ${name}`,
      feishuStarted: (name) => `已拉起新会话处理 ${name}`,
      openedNative: (name) => `已在原生标签页打开 ${name}`,
      nativeUnavailable: '当前环境不支持原生标签页，已打开内联预览',
      noConvTitle: '未检测到当前会话',
      noConvDesc: '请在一个 Antigravity 对话中打开此侧边栏面板。',
      emptyAllTitle: '本会话暂无涉及的文件',
      emptyAllDesc: '当模型新建、修改或读取文档后，这里会自动更新。',
      emptyFilteredTitle: '当前筛选条件下没有匹配文档',
      emptyFilteredDesc: (total) => `本会话共有 ${total} 个文件，可切换上方筛选条件查看。`,
      showExcludedMeta: (n) => `显示被排除的元文件 (${n})`,
      includeReadFiles: '包含纯读取文件',
      resetFilters: '显示全部文件',
      switchToMdHtml: '切换 MD + HTML',
      justNow: '刚刚',
      minsAgo: (n) => `${n}分钟前`,
      hoursAgo: (n) => `${n}小时前`,
      daysAgo: (n) => `${n}天前`,
      truncatedNotice: '（文件超过 1MB，已截断显示）',
    },
    en: {
      title: 'Session Docs',
      starredTitle: '★ Starred Docs',
      searchPlaceholder: 'Filter by filename or path... (/ to focus)',
      starredSearchPlaceholder: 'Search starred files, paths, or conversation titles...',
      groupByConv: 'Group by Session',
      flatList: 'Flat List',
      jumpConv: 'Open Chat ↗',
      previewConvBtn: 'Open Chat',
      starredEmptyTitle: 'No starred documents yet',
      starredEmptyDesc: 'Open Session Docs in any conversation side pane and click ☆ on a document to pin it here.',
      starredPreviewPlaceholder: 'Select any starred document on the left to preview it here',
      typeMarkdown: 'Markdown',
      typeHtml: 'HTML',
      typeMdHtml: 'MD + HTML',
      typeCustom: 'Custom',
      typeAll: 'All Files',
      gitAll: 'All Git',
      gitUncommitted: 'Uncommitted',
      gitCommitted: 'Committed',
      gitNonGit: 'Non-Git / Artifacts',
      srcGenerated: 'Generated / Edited',
      srcCreated: 'Created Only',
      srcAll: 'All Touched',
      excludeMetaChip: 'Hide Meta',
      excludeMetaTooltip: 'Exclude repo boilerplate & agent rule files like README*, CONTRIBUTING*, CHANGELOG*, SKILL.md, AGENTS.md (configurable in Settings)',
      starOnlyChip: '★ Starred',
      starAdd: 'Star & pin to top (this session)',
      starRemove: 'Unstar',
      starAdded: 'Pinned to top',
      starRemoved: 'Unstarred',
      sortRecent: 'Most Recent',
      sortTurn: 'By Turn',
      sortName: 'By Name',
      actionCreated: 'Created',
      actionEdited: 'Edited',
      actionArtifact: 'Artifact',
      actionCommand: 'Command',
      actionRead: 'Read',
      actionMentioned: 'Mentioned',
      gitTagUncommitted: 'Uncommitted',
      gitTagUntracked: 'Untracked',
      gitTagModified: 'Modified',
      gitTagStaged: 'Staged',
      gitTagDeleted: 'Deleted',
      gitTagRenamed: 'Renamed',
      gitTagCommitted: 'Committed',
      gitTagIgnored: 'Ignored',
      gitTagArtifact: 'Artifact',
      gitTagNonGit: 'Non-Git',
      turnLabel: (n) => `Turn ${n}`,
      btnOpen: 'Open',
      btnOpenTitle: 'Open with system default app',
      btnPreview: 'Preview',
      btnReveal: 'Reveal',
      btnCopy: 'Copy',
      btnNative: 'Open Tab',
      btnFeishuTitle: 'Start a new Agy conversation with your configured Feishu prompt',
      btnFeishuBusy: 'Starting...',
      modeRaw: 'Source',
      modeRender: 'Render',
      settingsTitle: 'Filter & Action Settings',
      defaultTypeLabel: 'Default File Type',
      customExtLabel: 'Custom Extensions (comma or space separated)',
      defaultGitLabel: 'Default Git Status',
      defaultSourceLabel: 'Default Source Filter',
      excludeMetaLabel: 'Exclude common meta/boilerplate files by default (README, SKILL, etc.)',
      excludePatternsLabel: 'Exclude patterns (* wildcard supported, comma or newline separated)',
      resetExclude: 'Reset Defaults',
      feishuSectionLabel: 'Convert to Feishu Doc (New Agy Conversation)',
      feishuLabelField: 'Button Label',
      feishuPromptField: 'Prompt Template ({path}, {name}, {dir} supported)',
      feishuModelField: 'Model for New Conversation',
      feishuAutoOpenField: 'Automatically switch to the new conversation',
      includeArtifactsLabel: 'Include Session Artifacts (brain folder)',
      showMissingLabel: 'Show deleted file entries',
      langLabel: 'Language',
      save: 'Save Settings',
      saved: 'Settings saved',
      copied: 'Path copied',
      revealed: 'Revealed in file manager',
      openedDefault: (name) => `Opened ${name} with system default app`,
      feishuStarted: (name) => `Started new conversation for ${name}`,
      openedNative: (name) => `Opened ${name} in native tab`,
      nativeUnavailable: 'Native tab unavailable, opened inline preview',
      noConvTitle: 'No active conversation detected',
      noConvDesc: 'Open this side pane from an Antigravity conversation.',
      emptyAllTitle: 'No files touched in this session yet',
      emptyAllDesc: 'Files created, edited, or read by the agent will appear here automatically.',
      emptyFilteredTitle: 'No documents match current filters',
      emptyFilteredDesc: (total) => `${total} total file(s) in this session. Try adjusting the filters above.`,
      showExcludedMeta: (n) => `Show hidden meta files (${n})`,
      includeReadFiles: 'Include Read-Only Files',
      resetFilters: 'Show All Files',
      switchToMdHtml: 'Switch to MD + HTML',
      justNow: 'Just now',
      minsAgo: (n) => `${n}m ago`,
      hoursAgo: (n) => `${n}h ago`,
      daysAgo: (n) => `${n}d ago`,
      truncatedNotice: '(Truncated at 1MB)',
    },
  };

  const state = {
    mode: 'session', // 'session' | 'starred'
    conversationId: '',
    workspaceUris: [],
    allFiles: [],
    defaultExcludePatterns: [...FALLBACK_EXCLUDE_PATTERNS],
    defaultFeishuPrompt: FALLBACK_FEISHU_PROMPT,
    prefs: {
      defaultTypePreset: 'markdown',
      customExtensions: ['.md', '.mdx', '.markdown', '.html', '.htm'],
      defaultGitFilter: 'all',
      defaultSourceFilter: 'generated',
      excludeMetaFiles: true,
      excludePatterns: [...FALLBACK_EXCLUDE_PATTERNS],
      includeBrainArtifacts: true,
      showMissingFiles: false,
      sortBy: 'recent',
      lang: 'auto',
      feishuActionLabel: '转飞书',
      feishuPromptTemplate: FALLBACK_FEISHU_PROMPT,
      feishuModel: 'flash',
      feishuAutoOpenChat: true,
    },
    convertingPaths: new Set(),
    typeFilter: 'markdown',
    gitFilter: 'all',
    sourceFilter: 'generated',
    excludeMeta: true,
    starredOnly: false,
    groupByConv: true,
    sortBy: 'recent',
    query: '',
    initializedFromPrefs: false,
    loading: false,
    previewFile: null,
    previewContent: '',
    previewTruncated: false,
    previewRaw: false,
  };

  const $ = (id) => document.getElementById(id);

  function getLang() {
    if (state.prefs.lang === 'zh' || state.prefs.lang === 'en') return state.prefs.lang;
    const nav = (navigator.language || 'en').toLowerCase();
    return nav.startsWith('zh') ? 'zh' : 'en';
  }

  function t(key, ...args) {
    const dict = I18N[getLang()] || I18N.en;
    const val = dict[key];
    return typeof val === 'function' ? val(...args) : val ?? key;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 1800);
  }

  async function apiPost(path, body = {}) {
    const fetcher = window.sidecar?.fetch || ((u, opts) => fetch(u, opts));
    const res = await fetcher(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
    return data;
  }

  function matchesExcludePattern(file, patterns) {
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

  function isExcludedByMeta(file) {
    return matchesExcludePattern(file, state.prefs.excludePatterns || []);
  }

  function matchesType(file, preset) {
    const ext = (file.ext || '').toLowerCase();
    if (preset === 'all') return true;
    if (preset === 'markdown') return MD_EXTS.has(ext);
    if (preset === 'html') return HTML_EXTS.has(ext);
    if (preset === 'md_html') return MD_HTML_EXTS.has(ext);
    if (preset === 'custom') {
      const customSet = new Set((state.prefs.customExtensions || []).map((e) => e.toLowerCase()));
      return customSet.has(ext);
    }
    return true;
  }

  function matchesGit(file, gitFilter) {
    if (gitFilter === 'all') return true;
    if (gitFilter === 'uncommitted') return file.gitState === 'uncommitted';
    if (gitFilter === 'committed') return file.gitState === 'committed';
    if (gitFilter === 'non-git') return file.gitState === 'non-git' || file.gitState === 'ignored';
    return true;
  }

  function matchesSource(file, sourceFilter) {
    if (sourceFilter === 'all') return true;
    if (sourceFilter === 'generated') return Boolean(file.isGenerated);
    if (sourceFilter === 'created') return (file.actions || []).includes('created') || Boolean(file.isArtifact);
    return true;
  }

  function matchesQuery(file, q) {
    if (!q) return true;
    const lower = q.toLowerCase();
    return (
      (file.name || '').toLowerCase().includes(lower) ||
      (file.displayDir || '').toLowerCase().includes(lower) ||
      (file.path || '').toLowerCase().includes(lower) ||
      (file.conversationTitle || '').toLowerCase().includes(lower)
    );
  }

  function getBaseFiles() {
    if (state.mode === 'starred') return state.allFiles;
    if (state.prefs.showMissingFiles) return state.allFiles;
    return state.allFiles.filter((f) => f.exists);
  }

  function getActiveFilesWithoutMetaFilter() {
    const base = getBaseFiles();
    if (state.mode === 'starred') {
      return base.filter(
        (f) =>
          matchesType(f, state.typeFilter) &&
          matchesGit(f, state.gitFilter) &&
          matchesQuery(f, state.query)
      );
    }
    return base.filter(
      (f) =>
        matchesType(f, state.typeFilter) &&
        matchesGit(f, state.gitFilter) &&
        matchesSource(f, state.sourceFilter) &&
        matchesQuery(f, state.query)
    );
  }

  function getFilteredFiles() {
    const preMeta = getActiveFilesWithoutMetaFilter();
    let list =
      state.mode === 'session' && state.excludeMeta
        ? preMeta.filter((f) => !isExcludedByMeta(f))
        : preMeta;
    if (state.mode === 'session' && state.starredOnly) {
      list = list.filter((f) => f.starred);
    }

    const sorted = [...list];
    const starOrder = (a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0);
    if (state.sortBy === 'name') {
      sorted.sort((a, b) => starOrder(a, b) || a.name.localeCompare(b.name));
    } else if (state.sortBy === 'turn' && state.mode === 'session') {
      sorted.sort((a, b) => starOrder(a, b) || (b.lastTurn - a.lastTurn) || (b.lastSeq - a.lastSeq));
    } else {
      sorted.sort((a, b) => starOrder(a, b) || (b.mtimeMs - a.mtimeMs) || ((b.lastSeq || 0) - (a.lastSeq || 0)));
    }
    return sorted;
  }

  function formatRelativeTime(mtimeMs) {
    if (!mtimeMs) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - mtimeMs) / 1000));
    if (diffSec < 45) return t('justNow');
    const mins = Math.floor(diffSec / 60);
    if (mins < 60) return t('minsAgo', mins);
    const hours = Math.floor(mins / 60);
    if (hours < 24) return t('hoursAgo', hours);
    return t('daysAgo', Math.floor(hours / 24));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Compact zero-dependency Markdown renderer (XSS-safe: all raw HTML escaped first)
  function renderMarkdown(md) {
    const lines = String(md || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let inCode = false;
    let codeBuf = [];
    let inUl = false;
    let inOl = false;

    const closeLists = () => {
      if (inUl) { out.push('</ul>'); inUl = false; }
      if (inOl) { out.push('</ol>'); inOl = false; }
    };

    const inline = (raw) => {
      let s = escapeHtml(raw);
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
      return s;
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().startsWith('```')) {
        closeLists();
        if (!inCode) {
          inCode = true;
          codeBuf = [];
        } else {
          out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
          inCode = false;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(line);
        continue;
      }
      if (!line.trim()) {
        closeLists();
        continue;
      }

      const hMatch = /^(#{1,4})\s+(.+)$/.exec(line);
      if (hMatch) {
        closeLists();
        const level = hMatch[1].length;
        out.push(`<h${level}>${inline(hMatch[2])}</h${level}>`);
        continue;
      }

      if (/^>\s?/.test(line)) {
        closeLists();
        out.push(`<blockquote>${inline(line.replace(/^>\s?/, ''))}</blockquote>`);
        continue;
      }

      const ulMatch = /^\s*[-*+]\s+(.+)$/.exec(line);
      if (ulMatch) {
        if (inOl) { out.push('</ol>'); inOl = false; }
        if (!inUl) { out.push('<ul>'); inUl = true; }
        let content = ulMatch[1];
        content = content.replace(/^\[x\]\s+/i, '☑ ').replace(/^\[\s\]\s+/, '☐ ');
        out.push(`<li>${inline(content)}</li>`);
        continue;
      }

      const olMatch = /^\s*\d+\.\s+(.+)$/.exec(line);
      if (olMatch) {
        if (inUl) { out.push('</ul>'); inUl = false; }
        if (!inOl) { out.push('<ol>'); inOl = true; }
        out.push(`<li>${inline(olMatch[1])}</li>`);
        continue;
      }

      if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
        closeLists();
        const parseRow = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const headers = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        i--;
        out.push(
          '<table><thead><tr>' +
          headers.map((h) => `<th>${inline(h)}</th>`).join('') +
          '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') +
          '</tbody></table>'
        );
        continue;
      }

      closeLists();
      out.push(`<p>${inline(line)}</p>`);
    }

    closeLists();
    if (inCode) {
      out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
    }
    return out.join('\n');
  }

  function getActionBadge(file) {
    const map = {
      created: { label: t('actionCreated'), cls: 'pill-created' },
      edited: { label: t('actionEdited'), cls: 'pill-edited' },
      artifact: { label: t('actionArtifact'), cls: 'pill-artifact' },
      command: { label: t('actionCommand'), cls: 'pill-command' },
      read: { label: t('actionRead'), cls: 'pill-read' },
      mentioned: { label: t('actionMentioned'), cls: 'pill-mentioned' },
    };
    return map[file.primaryAction] || map.mentioned;
  }

  function getGitBadge(file) {
    if (file.gitState === 'uncommitted') {
      const detailMap = {
        untracked: t('gitTagUntracked'),
        modified: t('gitTagModified'),
        staged: t('gitTagStaged'),
        deleted: t('gitTagDeleted'),
        renamed: t('gitTagRenamed'),
      };
      const detail = detailMap[file.gitDetail] || '';
      return {
        label: detail ? `${t('gitTagUncommitted')} ${detail}` : t('gitTagUncommitted'),
        cls: 'pill-uncommitted',
      };
    }
    if (file.gitState === 'committed') {
      return { label: t('gitTagCommitted'), cls: 'pill-committed' };
    }
    if (file.gitState === 'ignored') {
      return { label: t('gitTagIgnored'), cls: 'pill-ignored' };
    }
    return {
      label: file.isArtifact ? t('gitTagArtifact') : t('gitTagNonGit'),
      cls: 'pill-nongit',
    };
  }

  function applyStaticI18n() {
    $('header-title').textContent = state.mode === 'starred' ? t('starredTitle') : t('title');
    $('search-input').placeholder =
      state.mode === 'starred' ? t('starredSearchPlaceholder') : t('searchPlaceholder');
    const sortSel = $('sort-select');
    sortSel.options[0].textContent = t('sortRecent');
    sortSel.options[1].textContent = t('sortTurn');
    sortSel.options[1].hidden = state.mode === 'starred';
    sortSel.options[2].textContent = t('sortName');
    $('btn-preview-native').textContent = t('btnNative');
    $('btn-preview-open').textContent = t('btnOpen');
    $('btn-preview-open').title = t('btnOpenTitle');
    $('btn-preview-reveal').textContent = t('btnReveal');
    $('btn-preview-conv').textContent = t('previewConvBtn');
    $('btn-preview-feishu').textContent = state.prefs.feishuActionLabel || '转飞书';
    $('btn-preview-feishu').title = t('btnFeishuTitle');
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (k === 'title') return;
      if (k && I18N[getLang()]?.[k]) {
        el.textContent = t(k);
      }
    });
  }

  function renderFilters() {
    const base = getBaseFiles();
    const isStarredMode = state.mode === 'starred';
    const bySourceQueryMeta = base.filter(
      (f) =>
        matchesQuery(f, state.query) &&
        (isStarredMode || (matchesSource(f, state.sourceFilter) && (!state.excludeMeta || !isExcludedByMeta(f))))
    );

    const typeItems = isStarredMode
      ? [
          { id: 'all', label: t('typeAll') },
          { id: 'markdown', label: t('typeMarkdown') },
          { id: 'html', label: t('typeHtml') },
          { id: 'custom', label: t('typeCustom') },
        ]
      : [
          { id: 'markdown', label: t('typeMarkdown') },
          { id: 'html', label: t('typeHtml') },
          { id: 'md_html', label: t('typeMdHtml') },
          { id: 'custom', label: t('typeCustom') },
          { id: 'all', label: t('typeAll') },
        ];

    const typeContainer = $('type-filters');
    typeContainer.innerHTML = '';
    for (const item of typeItems) {
      const count = bySourceQueryMeta.filter(
        (f) => matchesType(f, item.id) && matchesGit(f, state.gitFilter)
      ).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip${state.typeFilter === item.id ? ' active' : ''}`;
      btn.innerHTML = `<span>${escapeHtml(item.label)}</span><span class="chip-count">${count}</span>`;
      btn.addEventListener('click', () => {
        state.typeFilter = item.id;
        render();
      });
      typeContainer.appendChild(btn);
    }

    const byTypeSourceQueryMeta = bySourceQueryMeta.filter((f) => matchesType(f, state.typeFilter));
    const gitItems = [
      { id: 'all', label: t('gitAll') },
      { id: 'uncommitted', label: t('gitUncommitted') },
      { id: 'committed', label: t('gitCommitted') },
      { id: 'non-git', label: t('gitNonGit') },
    ];

    const gitContainer = $('git-filters');
    gitContainer.innerHTML = '';
    for (const item of gitItems) {
      const count = byTypeSourceQueryMeta.filter((f) => matchesGit(f, item.id)).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip${state.gitFilter === item.id ? ' active' : ''}`;
      btn.innerHTML = `<span>${escapeHtml(item.label)}</span><span class="chip-count">${count}</span>`;
      btn.addEventListener('click', () => {
        state.gitFilter = item.id;
        render();
      });
      gitContainer.appendChild(btn);
    }

    const srcContainer = $('source-filters');
    srcContainer.innerHTML = '';

    if (isStarredMode) {
      const groupItems = [
        { id: true, label: t('groupByConv') },
        { id: false, label: t('flatList') },
      ];
      for (const item of groupItems) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chip compact${state.groupByConv === item.id ? ' active' : ''}`;
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          state.groupByConv = item.id;
          render();
        });
        srcContainer.appendChild(btn);
      }
    } else {
      const srcItems = [
        { id: 'generated', label: t('srcGenerated') },
        { id: 'created', label: t('srcCreated') },
        { id: 'all', label: t('srcAll') },
      ];
      for (const item of srcItems) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `chip compact${state.sourceFilter === item.id ? ' active' : ''}`;
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          state.sourceFilter = item.id;
          render();
        });
        srcContainer.appendChild(btn);
      }

      const hiddenMetaCount = getActiveFilesWithoutMetaFilter().filter((f) => isExcludedByMeta(f)).length;
      const metaBtn = document.createElement('button');
      metaBtn.type = 'button';
      metaBtn.className = `chip compact meta-toggle${state.excludeMeta ? ' active' : ''}`;
      metaBtn.title = t('excludeMetaTooltip');
      metaBtn.innerHTML =
        `<span>${escapeHtml(t('excludeMetaChip'))}</span>` +
        (hiddenMetaCount > 0 ? `<span class="chip-count">${state.excludeMeta ? `-${hiddenMetaCount}` : hiddenMetaCount}</span>` : '');
      metaBtn.addEventListener('click', () => {
        state.excludeMeta = !state.excludeMeta;
        render();
      });
      srcContainer.appendChild(metaBtn);

      const totalStarred = getBaseFiles().filter((f) => f.starred).length;
      if (totalStarred === 0 && state.starredOnly) {
        state.starredOnly = false;
      }
      if (totalStarred > 0) {
        const starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = `chip compact star-toggle${state.starredOnly ? ' active' : ''}`;
        starBtn.innerHTML = `<span>${escapeHtml(t('starOnlyChip'))}</span><span class="chip-count">${totalStarred}</span>`;
        starBtn.addEventListener('click', () => {
          state.starredOnly = !state.starredOnly;
          render();
        });
        srcContainer.appendChild(starBtn);
      }
    }

    $('sort-select').value = state.sortBy;
  }

  function openNativeTab(file) {
    if (!file?.uri) return;
    if (window.parent !== window && window.sidecar?.ui?.toggleAuxPane) {
      window.sidecar.ui.toggleAuxPane({ tabType: 'fileView', uri: file.uri });
      showToast(t('openedNative', file.name));
    } else {
      showToast(t('nativeUnavailable'));
      openInlinePreview(file);
    }
  }

  async function copyPath(file) {
    try {
      await navigator.clipboard.writeText(file.path);
      showToast(t('copied'));
    } catch {
      const ta = document.createElement('textarea');
      ta.value = file.path;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(t('copied'));
    }
  }

  function openConversation(convId) {
    if (!convId) return;
    if (window.sidecar?.ui?.toggleConversation) {
      window.sidecar.ui.toggleConversation(convId);
    }
  }

  async function toggleStar(file) {
    if (!file || !file.exists) return;
    const convId = file.conversationId || state.conversationId;
    const prev = Boolean(file.starred);
    file.starred = !prev;
    if (state.mode === 'starred' && !file.starred) {
      state.allFiles = state.allFiles.filter((f) => !(f.path === file.path && f.conversationId === file.conversationId));
      if (state.previewFile && state.previewFile.path === file.path && state.previewFile.conversationId === file.conversationId) {
        state.previewFile = null;
        renderEmptyPreviewPane();
      }
    }
    render();
    try {
      const res = await apiPost('/api/star', {
        conversationId: convId,
        path: file.path,
      });
      file.starred = Boolean(res.starred);
      showToast(file.starred ? t('starAdded') : t('starRemoved'));
      if (state.mode === 'starred') {
        await refresh(false);
      } else {
        render();
      }
    } catch (err) {
      file.starred = prev;
      if (state.mode === 'starred') await refresh(false);
      else render();
      showToast(err.message);
    }
  }

  async function revealFile(file) {
    try {
      await apiPost('/api/reveal', {
        conversationId: file.conversationId || state.conversationId,
        path: file.path,
      });
      showToast(t('revealed'));
    } catch (err) {
      showToast(err.message);
    }
  }

  async function openWithDefaultApp(file) {
    if (!file?.path) return;
    try {
      await apiPost('/api/open-default', {
        conversationId: file.conversationId || state.conversationId,
        path: file.path,
      });
      showToast(t('openedDefault', file.name));
    } catch (err) {
      showToast(err.message);
    }
  }

  async function convertToFeishu(file) {
    if (!file?.path || !file.exists) return;
    if (state.convertingPaths.has(file.path)) return;
    state.convertingPaths.add(file.path);
    renderList();
    updatePreviewFeishuBtn();

    try {
      const res = await apiPost('/api/convert-feishu', {
        conversationId: file.conversationId || state.conversationId,
        path: file.path,
      });
      showToast(t('feishuStarted', file.name));
      if (res?.conversationId && state.prefs.feishuAutoOpenChat !== false) {
        openConversation(res.conversationId);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      state.convertingPaths.delete(file.path);
      renderList();
      updatePreviewFeishuBtn();
    }
  }

  function updatePreviewFeishuBtn() {
    const btn = $('btn-preview-feishu');
    if (!btn) return;
    const busy = Boolean(state.previewFile && state.convertingPaths.has(state.previewFile.path));
    btn.disabled = busy;
    btn.textContent = busy ? t('btnFeishuBusy') : (state.prefs.feishuActionLabel || '转飞书');
  }

  function renderEmptyPreviewPane() {
    $('preview-filename').textContent = t('starredTitle');
    $('preview-meta').textContent = '';
    $('btn-preview-mode').style.display = 'none';
    $('btn-preview-native').classList.add('hidden');
    $('btn-preview-open').classList.add('hidden');
    $('btn-preview-reveal').classList.add('hidden');
    $('btn-preview-conv').classList.add('hidden');
    $('btn-preview-feishu').classList.add('hidden');
    $('preview-body').innerHTML = `<div class="empty-state"><div class="empty-desc">${escapeHtml(t('starredPreviewPlaceholder'))}</div></div>`;
  }

  async function openInlinePreview(file) {
    state.previewFile = file;
    state.previewRaw = false;
    $('preview-filename').textContent = file.name;
    $('preview-meta').textContent = file.displayDir;
    $('btn-preview-native').classList.remove('hidden');
    $('btn-preview-open').classList.remove('hidden');
    $('btn-preview-reveal').classList.remove('hidden');
    $('btn-preview-feishu').classList.remove('hidden');
    $('btn-preview-conv').classList.toggle('hidden', !(state.mode === 'starred' && file.conversationId));
    updatePreviewFeishuBtn();
    $('preview-body').innerHTML = '<div class="empty-state">Loading...</div>';
    $('preview-drawer').classList.remove('hidden');
    if (state.mode === 'starred') renderList();

    try {
      const res = await apiPost('/api/preview', {
        conversationId: file.conversationId || state.conversationId,
        path: file.path,
      });
      state.previewContent = res.content || '';
      state.previewTruncated = Boolean(res.truncated);
      renderPreviewBody();
    } catch (err) {
      $('preview-body').innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
    }
  }

  function renderPreviewBody() {
    const file = state.previewFile;
    if (!file) return;
    const body = $('preview-body');
    const ext = (file.ext || '').toLowerCase();
    const canRender = MD_EXTS.has(ext) || HTML_EXTS.has(ext);
    const modeBtn = $('btn-preview-mode');
    modeBtn.style.display = canRender ? '' : 'none';
    modeBtn.textContent = state.previewRaw ? t('modeRender') : t('modeRaw');

    const notice = state.previewTruncated
      ? `<p class="meta-text">${escapeHtml(t('truncatedNotice'))}</p>`
      : '';

    if (!state.previewRaw && MD_EXTS.has(ext)) {
      body.innerHTML = `${notice}<div class="md-view">${renderMarkdown(state.previewContent)}</div>`;
    } else if (!state.previewRaw && HTML_EXTS.has(ext)) {
      body.innerHTML = notice;
      const iframe = document.createElement('iframe');
      iframe.className = 'preview-iframe';
      iframe.setAttribute('sandbox', '');
      iframe.srcdoc = state.previewContent;
      body.appendChild(iframe);
    } else {
      body.innerHTML = `${notice}<pre class="preview-raw">${escapeHtml(state.previewContent)}</pre>`;
    }
  }

  function buildFileRow(file) {
    const isStarredMode = state.mode === 'starred';
    const isSelected =
      isStarredMode &&
      state.previewFile &&
      state.previewFile.path === file.path &&
      state.previewFile.conversationId === file.conversationId;

    const row = document.createElement('div');
    row.className = `file-item${file.exists ? '' : ' missing'}${file.starred && !isStarredMode ? ' starred' : ''}${isSelected ? ' selected' : ''}`;
    row.title = file.path;

    const ext = (file.ext || '').replace(/^\./, '') || 'FILE';
    const extClass = MD_EXTS.has(file.ext) ? 'md' : HTML_EXTS.has(file.ext) ? 'html' : '';
    const gitBadge = getGitBadge(file);
    const relTime = formatRelativeTime(file.mtimeMs);
    const starTitle = file.starred ? t('starRemove') : t('starAdd');

    let extraMetaHtml = '';
    if (isStarredMode) {
      const convMeta = !state.groupByConv && file.conversationTitle
        ? `<span class="meta-text">${escapeHtml(file.conversationTitle)}</span>`
        : '';
      extraMetaHtml = `
        <span class="pill ${gitBadge.cls}">${escapeHtml(gitBadge.label)}</span>
        ${convMeta}
        ${relTime ? `<span class="meta-text">${escapeHtml(relTime)}</span>` : ''}
      `;
    } else {
      const actionBadge = getActionBadge(file);
      const turnText = file.lastTurn > 0 ? t('turnLabel', file.lastTurn) : '';
      extraMetaHtml = `
        <span class="pill ${actionBadge.cls}">${escapeHtml(actionBadge.label)}</span>
        <span class="pill ${gitBadge.cls}">${escapeHtml(gitBadge.label)}</span>
        ${turnText ? `<span class="meta-text">${escapeHtml(turnText)}</span>` : ''}
        ${relTime ? `<span class="meta-text">${escapeHtml(relTime)}</span>` : ''}
      `;
    }

    const feishuBusy = state.convertingPaths.has(file.path);
    const feishuLabel = feishuBusy ? t('btnFeishuBusy') : (state.prefs.feishuActionLabel || '转飞书');

    row.innerHTML = `
      <div class="file-main">
        <button type="button" class="star-btn${file.starred ? ' starred' : ''}" data-act="star" title="${escapeHtml(starTitle)}" aria-label="${escapeHtml(starTitle)}" ${file.exists ? '' : 'disabled'}>${file.starred ? '★' : '☆'}</button>
        <span class="ext-badge ${extClass}">${escapeHtml(ext.slice(0, 4))}</span>
        <div class="file-info">
          <div class="file-name-row">
            <span class="file-name">${escapeHtml(file.name)}</span>
          </div>
          <div class="file-dir">${escapeHtml(file.displayDir)}</div>
          <div class="file-meta-row">${extraMetaHtml}</div>
        </div>
      </div>
      <div class="file-actions">
        <button type="button" class="mini-btn" data-act="open" title="${escapeHtml(t('btnOpenTitle'))}" ${file.exists ? '' : 'disabled'}>${escapeHtml(t('btnOpen'))}</button>
        ${isStarredMode ? '' : `<button type="button" class="mini-btn" data-act="preview" title="${escapeHtml(t('btnPreview'))}" ${file.exists ? '' : 'disabled'}>${escapeHtml(t('btnPreview'))}</button>`}
        <button type="button" class="mini-btn" data-act="reveal" title="${escapeHtml(t('btnReveal'))}" ${file.exists ? '' : 'disabled'}>${escapeHtml(t('btnReveal'))}</button>
        <button type="button" class="mini-btn" data-act="copy" title="${escapeHtml(t('btnCopy'))}">${escapeHtml(t('btnCopy'))}</button>
        <button type="button" class="mini-btn accent-btn" data-act="feishu" title="${escapeHtml(t('btnFeishuTitle'))}" ${file.exists && !feishuBusy ? '' : 'disabled'}>${escapeHtml(feishuLabel)}</button>
      </div>
    `;

    row.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-act]');
      if (btn) {
        e.stopPropagation();
        const act = btn.getAttribute('data-act');
        if (act === 'star') toggleStar(file);
        else if (act === 'open') openWithDefaultApp(file);
        else if (act === 'preview') openInlinePreview(file);
        else if (act === 'reveal') revealFile(file);
        else if (act === 'copy') copyPath(file);
        else if (act === 'feishu') convertToFeishu(file);
        return;
      }
      if (isStarredMode) {
        openInlinePreview(file);
      } else {
        openNativeTab(file);
      }
    });

    return row;
  }

  function renderList() {
    const container = $('file-list');
    const isStarredMode = state.mode === 'starred';
    const base = getBaseFiles();
    const preMeta = getActiveFilesWithoutMetaFilter();
    const filtered = getFilteredFiles();
    const hiddenMetaCount = !isStarredMode && state.excludeMeta ? preMeta.length - filtered.length : 0;

    $('count-badge').textContent = `${filtered.length} / ${base.length}`;

    if (!isStarredMode && !state.conversationId) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-title">${escapeHtml(t('noConvTitle'))}</div>
          <div class="empty-desc">${escapeHtml(t('noConvDesc'))}</div>
        </div>`;
      return;
    }

    if (base.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-title">${escapeHtml(isStarredMode ? t('starredEmptyTitle') : t('emptyAllTitle'))}</div>
          <div class="empty-desc">${escapeHtml(isStarredMode ? t('starredEmptyDesc') : t('emptyAllDesc'))}</div>
        </div>`;
      if (isStarredMode && !state.previewFile) renderEmptyPreviewPane();
      return;
    }

    if (filtered.length === 0) {
      const actionBtns = [];
      if (hiddenMetaCount > 0) {
        actionBtns.push(`<button id="btn-empty-unhide-meta" class="text-btn">${escapeHtml(t('showExcludedMeta', hiddenMetaCount))}</button>`);
      }
      if (!isStarredMode && state.sourceFilter !== 'all') {
        actionBtns.push(`<button id="btn-empty-include-read" class="text-btn">${escapeHtml(t('includeReadFiles'))}</button>`);
      }
      if (!isStarredMode && state.typeFilter === 'markdown') {
        actionBtns.push(`<button id="btn-empty-mdhtml" class="text-btn">${escapeHtml(t('switchToMdHtml'))}</button>`);
      }
      actionBtns.push(`<button id="btn-empty-reset" class="text-btn">${escapeHtml(t('resetFilters'))}</button>`);

      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-title">${escapeHtml(t('emptyFilteredTitle'))}</div>
          <div class="empty-desc">${escapeHtml(t('emptyFilteredDesc', base.length))}</div>
          <div class="empty-actions" style="flex-wrap:wrap;justify-content:center;">${actionBtns.join('')}</div>
        </div>`;

      const unhideBtn = $('btn-empty-unhide-meta');
      if (unhideBtn) {
        unhideBtn.addEventListener('click', () => {
          state.excludeMeta = false;
          render();
        });
      }
      const incReadBtn = $('btn-empty-include-read');
      if (incReadBtn) {
        incReadBtn.addEventListener('click', () => {
          state.sourceFilter = 'all';
          render();
        });
      }
      const mdHtmlBtn = $('btn-empty-mdhtml');
      if (mdHtmlBtn) {
        mdHtmlBtn.addEventListener('click', () => {
          state.typeFilter = 'md_html';
          render();
        });
      }
      $('btn-empty-reset').addEventListener('click', () => {
        state.typeFilter = 'all';
        state.gitFilter = 'all';
        state.sourceFilter = 'all';
        state.excludeMeta = false;
        state.starredOnly = false;
        state.query = '';
        $('search-input').value = '';
        render();
      });
      return;
    }

    const frag = document.createDocumentFragment();
    if (isStarredMode && state.groupByConv) {
      const groups = new Map(); // convId -> { title, items }
      for (const file of filtered) {
        const cid = file.conversationId || 'unknown';
        if (!groups.has(cid)) {
          groups.set(cid, { title: file.conversationTitle || cid.slice(0, 8), items: [] });
        }
        groups.get(cid).items.push(file);
      }

      for (const [cid, group] of groups.entries()) {
        const section = document.createElement('div');
        section.className = 'conv-group';

        const header = document.createElement('div');
        header.className = 'conv-group-header';
        header.innerHTML = `
          <span class="conv-group-title" title="${escapeHtml(group.title)}">${escapeHtml(group.title)} (${group.items.length})</span>
          <button type="button" class="conv-jump-btn">${escapeHtml(t('jumpConv'))}</button>
        `;
        header.querySelector('.conv-jump-btn').addEventListener('click', () => openConversation(cid));
        section.appendChild(header);

        for (const file of group.items) {
          section.appendChild(buildFileRow(file));
        }
        frag.appendChild(section);
      }
    } else {
      for (const file of filtered) {
        frag.appendChild(buildFileRow(file));
      }
    }

    container.innerHTML = '';
    container.appendChild(frag);

    if (isStarredMode && !state.previewFile) {
      renderEmptyPreviewPane();
    }
  }

  function render() {
    applyStaticI18n();
    renderFilters();
    renderList();
  }

  function openSettings() {
    $('pref-default-type').value = state.prefs.defaultTypePreset;
    $('pref-custom-ext').value = (state.prefs.customExtensions || []).join(', ');
    $('pref-default-git').value = state.prefs.defaultGitFilter;
    $('pref-default-source').value = state.prefs.defaultSourceFilter;
    $('pref-exclude-meta').checked = Boolean(state.prefs.excludeMetaFiles);
    $('pref-exclude-patterns').value = (state.prefs.excludePatterns || []).join('\n');
    $('pref-feishu-label').value = state.prefs.feishuActionLabel || '转飞书';
    $('pref-feishu-prompt').value = state.prefs.feishuPromptTemplate || state.defaultFeishuPrompt;
    $('pref-feishu-model').value = state.prefs.feishuModel || 'flash';
    $('pref-feishu-auto-open').checked = state.prefs.feishuAutoOpenChat !== false;
    $('pref-include-artifacts').checked = Boolean(state.prefs.includeBrainArtifacts);
    $('pref-show-missing').checked = Boolean(state.prefs.showMissingFiles);
    $('pref-lang').value = state.prefs.lang || 'auto';
    $('settings-drawer').classList.remove('hidden');
  }

  async function saveSettings() {
    const payload = {
      defaultTypePreset: $('pref-default-type').value,
      customExtensions: $('pref-custom-ext').value,
      defaultGitFilter: $('pref-default-git').value,
      defaultSourceFilter: $('pref-default-source').value,
      excludeMetaFiles: $('pref-exclude-meta').checked,
      excludePatterns: $('pref-exclude-patterns').value,
      feishuActionLabel: $('pref-feishu-label').value,
      feishuPromptTemplate: $('pref-feishu-prompt').value,
      feishuModel: $('pref-feishu-model').value,
      feishuAutoOpenChat: $('pref-feishu-auto-open').checked,
      includeBrainArtifacts: $('pref-include-artifacts').checked,
      showMissingFiles: $('pref-show-missing').checked,
      sortBy: state.sortBy,
      lang: $('pref-lang').value,
    };
    try {
      const res = await apiPost('/api/prefs', payload);
      state.prefs = res.prefs;
      if (state.mode !== 'starred') {
        state.typeFilter = state.prefs.defaultTypePreset;
        state.gitFilter = state.prefs.defaultGitFilter;
        state.sourceFilter = state.prefs.defaultSourceFilter;
        state.excludeMeta = Boolean(state.prefs.excludeMetaFiles);
      }
      $('settings-drawer').classList.add('hidden');
      showToast(t('saved'));
      await refresh(true);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function refresh(showSpinner = false) {
    if (state.loading) return;
    state.loading = true;
    const btn = $('btn-refresh');
    if (showSpinner) btn.classList.add('spinning');

    try {
      const endpoint = state.mode === 'starred' ? '/api/starred-files' : '/api/session-files';
      const body =
        state.mode === 'starred'
          ? {}
          : { conversationId: state.conversationId, workspaceUris: state.workspaceUris };
      const res = await apiPost(endpoint, body);
      state.allFiles = Array.isArray(res.files) ? res.files : [];
      if (Array.isArray(res.defaultExcludePatterns)) {
        state.defaultExcludePatterns = res.defaultExcludePatterns;
      }
      if (typeof res.defaultFeishuPrompt === 'string' && res.defaultFeishuPrompt) {
        state.defaultFeishuPrompt = res.defaultFeishuPrompt;
      }
      if (res.prefs) {
        state.prefs = res.prefs;
        if (!state.initializedFromPrefs) {
          if (state.mode === 'starred') {
            state.typeFilter = 'all';
            state.gitFilter = 'all';
            state.sortBy = 'recent';
          } else {
            state.typeFilter = state.prefs.defaultTypePreset || 'markdown';
            state.gitFilter = state.prefs.defaultGitFilter || 'all';
            state.sourceFilter = state.prefs.defaultSourceFilter || 'generated';
            state.excludeMeta =
              typeof state.prefs.excludeMetaFiles === 'boolean' ? state.prefs.excludeMetaFiles : true;
            state.sortBy = state.prefs.sortBy || 'recent';
          }
          state.initializedFromPrefs = true;
        }
      }
      render();
    } catch (err) {
      console.error('[session-docs] refresh failed:', err);
    } finally {
      state.loading = false;
      btn.classList.remove('spinning');
    }
  }

  function bindEvents() {
    $('btn-refresh').addEventListener('click', () => refresh(true));
    $('btn-settings').addEventListener('click', openSettings);
    $('btn-close-settings').addEventListener('click', () => $('settings-drawer').classList.add('hidden'));
    $('btn-save-settings').addEventListener('click', saveSettings);
    $('btn-reset-exclude').addEventListener('click', () => {
      $('pref-exclude-patterns').value = state.defaultExcludePatterns.join('\n');
    });
    $('btn-reset-feishu').addEventListener('click', () => {
      $('pref-feishu-label').value = '转飞书';
      $('pref-feishu-prompt').value = state.defaultFeishuPrompt;
      $('pref-feishu-model').value = 'flash';
      $('pref-feishu-auto-open').checked = true;
    });

    $('btn-close-preview').addEventListener('click', () => {
      $('preview-drawer').classList.add('hidden');
      state.previewFile = null;
    });
    $('btn-preview-mode').addEventListener('click', () => {
      state.previewRaw = !state.previewRaw;
      renderPreviewBody();
    });
    $('btn-preview-native').addEventListener('click', () => {
      if (state.previewFile) openNativeTab(state.previewFile);
    });
    $('btn-preview-open').addEventListener('click', () => {
      if (state.previewFile) openWithDefaultApp(state.previewFile);
    });
    $('btn-preview-reveal').addEventListener('click', () => {
      if (state.previewFile) revealFile(state.previewFile);
    });
    $('btn-preview-feishu').addEventListener('click', () => {
      if (state.previewFile) convertToFeishu(state.previewFile);
    });
    $('btn-preview-conv').addEventListener('click', () => {
      if (state.previewFile?.conversationId) openConversation(state.previewFile.conversationId);
    });

    $('search-input').addEventListener('input', (e) => {
      state.query = e.target.value.trim();
      render();
    });

    $('sort-select').addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      render();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!$('preview-drawer').classList.contains('hidden')) {
          $('preview-drawer').classList.add('hidden');
          state.previewFile = null;
        } else if (!$('settings-drawer').classList.contains('hidden')) {
          $('settings-drawer').classList.add('hidden');
        } else if (document.activeElement === $('search-input') && state.query) {
          state.query = '';
          $('search-input').value = '';
          render();
        }
      } else if (
        e.key === '/' &&
        document.activeElement !== $('search-input') &&
        $('settings-drawer').classList.contains('hidden') &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        $('search-input').focus();
      }
    });
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    const isStarredView =
      window.location.pathname === '/starred' || params.get('view') === 'starred';
    state.mode = isStarredView ? 'starred' : 'session';
    $('app').classList.toggle('mode-starred', isStarredView);

    bindEvents();

    state.conversationId = window.sidecar?.conversationId || params.get('conversationId') || '';

    if (!isStarredView) {
      if (typeof window.sidecar?.onWorkspaceChange === 'function') {
        window.sidecar.onWorkspaceChange((uris) => {
          state.workspaceUris = Array.isArray(uris) ? uris : [];
          refresh(false);
        });
      }

      if (typeof window.sidecar?.getWorkspaceUris === 'function') {
        try {
          const uris = await Promise.race([
            window.sidecar.getWorkspaceUris(),
            new Promise((resolve) => setTimeout(() => resolve([]), 350)),
          ]);
          if (Array.isArray(uris) && uris.length > 0) {
            state.workspaceUris = uris;
          }
        } catch {
          // ignore
        }
      }
    }

    await refresh(true);

    setInterval(() => {
      if (!document.hidden && $('settings-drawer').classList.contains('hidden')) {
        refresh(false);
      }
    }, isStarredView ? 5000 : 3000);
  }

  init();
})();
