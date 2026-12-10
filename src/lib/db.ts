import { profile as defaultProfile } from '../data/profile';
import type { CloudflareEnv } from '../env';

export interface LinkItem {
  label: string;
  href: string;
}

export interface UpdateItem {
  date: string;
  text: string;
}

export interface LifeRow {
  label: string;
  content: string;
}

export interface ExperienceItem {
  period: string;
  role: string;
  org: string;
  desc: string;
}

export interface SiteProfile {
  name: string;
  englishName: string;
  avatar: string;
  city: string;
  shortBio: string;
  email: string;
  siteTitle: string;
  siteDescription: string;
  intro: string[];
  updates: UpdateItem[];
  lifeRows: LifeRow[];
  experience: ExperienceItem[];
  toolbox: string[];
  links: LinkItem[];
  lastUpdated: string;
}

export interface NoteRecord {
  id: number;
  slug: string;
  title: string;
  date: string;
  topic: string;
  summary: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRecord {
  id: number;
  slug: string;
  title: string;
  year: string;
  category: string;
  summary: string;
  stack: string;
  cover: string;
  demoUrl: string;
  githubUrl: string;
  body: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface PhotoRecord {
  id: number;
  title: string;
  place: string;
  date: string;
  note: string;
  src: string;
  images: string[];
  sortOrder: number;
  createdAt: string;
}

export function getEnv(locals: App.Locals): CloudflareEnv {
  const env = locals?.runtime?.env;
  if (!env?.DB) {
    throw new Error('缺少 Cloudflare D1 绑定 (DB)，请检查 wrangler.jsonc 配置');
  }
  return env;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function currentYearMonth(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}.${m}`;
}

function randomHex(byteLen: number): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeSlug(raw: string | undefined, prefix: 'note' | 'project'): string {
  const cleaned = (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  if (cleaned) return cleaned;

  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `${prefix}-${stamp}-${randomHex(3)}`;
}

async function ensureUniqueSlug(
  db: D1Database,
  table: 'notes' | 'projects',
  baseSlug: string,
  excludeId?: number
): Promise<string> {
  let candidate = baseSlug;
  let counter = 2;
  while (true) {
    const row = excludeId
      ? await db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).bind(candidate, excludeId).first<{ id: number }>()
      : await db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).bind(candidate).first<{ id: number }>();
    if (!row) return candidate;
    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }
}

const initializedDbs = new WeakSet<D1Database>();
const initializingDbs = new WeakMap<D1Database, Promise<void>>();

export async function ensureDb(env: CloudflareEnv): Promise<D1Database> {
  const db = env.DB;
  if (initializedDbs.has(db)) return db;

  let pending = initializingDbs.get(db);
  if (!pending) {
    pending = (async () => {
      await db.batch([
        db.prepare(`
          CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
          )
        `),
        db.prepare(`
          CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            year TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT '网页',
            summary TEXT NOT NULL DEFAULT '',
            stack TEXT NOT NULL DEFAULT '',
            cover TEXT NOT NULL DEFAULT '',
            demo_url TEXT NOT NULL DEFAULT '',
            github_url TEXT NOT NULL DEFAULT '',
            body TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 10,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )
        `),
        db.prepare(`
          CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            date TEXT NOT NULL,
            topic TEXT NOT NULL DEFAULT '生活',
            summary TEXT NOT NULL DEFAULT '',
            body TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )
        `),
        db.prepare(`
          CREATE TABLE IF NOT EXISTS photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            place TEXT NOT NULL DEFAULT '',
            date TEXT NOT NULL,
            note TEXT NOT NULL DEFAULT '',
            src TEXT NOT NULL,
            images TEXT NOT NULL DEFAULT '[]',
            sort_order INTEGER NOT NULL DEFAULT 10,
            created_at TEXT NOT NULL
          )
        `),
        db.prepare(`
          CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            expires_at INTEGER NOT NULL
          )
        `),
      ]);

      // Non-destructive upgrade for existing production D1 databases created before photo groups
      const photoCols = await db.prepare('PRAGMA table_info(photos)').all<{ name: string }>();
      const hasImagesCol = (photoCols.results || []).some((col) => col.name === 'images');
      if (!hasImagesCol) {
        try {
          await db.prepare(`ALTER TABLE photos ADD COLUMN images TEXT NOT NULL DEFAULT '[]'`).run();
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (!msg.toLowerCase().includes('duplicate column')) {
            throw err;
          }
        }
      }

      const seeded = await db
        .prepare('SELECT value FROM settings WHERE key = ?')
        .bind('seeded')
        .first<{ value: string }>();

      if (!seeded) {
        await seedInitialData(db);
      }

      initializedDbs.add(db);
    })().finally(() => {
      initializingDbs.delete(db);
    });

    initializingDbs.set(db, pending);
  }

  await pending;
  return db;
}

async function seedInitialData(db: D1Database): Promise<void> {
  const now = nowIso();

  const initialProfile: SiteProfile = {
    name: defaultProfile.name,
    englishName: defaultProfile.englishName,
    avatar: defaultProfile.avatar,
    city: defaultProfile.city,
    shortBio: defaultProfile.shortBio,
    email: defaultProfile.email,
    siteTitle: defaultProfile.siteTitle,
    siteDescription: defaultProfile.siteDescription,
    intro: defaultProfile.intro,
    updates: defaultProfile.updates,
    lifeRows: defaultProfile.lifeRows,
    experience: defaultProfile.experience,
    toolbox: defaultProfile.toolbox,
    links: defaultProfile.links,
    lastUpdated: defaultProfile.lastUpdated,
  };

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .bind('profile_json', JSON.stringify(initialProfile)),

    db
      .prepare(
        `INSERT OR IGNORE INTO projects
          (slug, title, year, category, summary, stack, cover, demo_url, github_url, body, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        'zhijing-408',
        '智镜 408：知识图谱与个性化错题诊断系统',
        '2026',
        '网页',
        '面向计算机考研 408 复习的知识图谱与个性化错题诊断系统，覆盖操作系统、数据结构、计算机组成原理与计算机网络 668 个知识点与 1,500+ 道题目。',
        'React · 知识图谱 · 个性化组卷',
        '',
        '',
        '',
        `### 知识图谱构建

面向计算机考研 408 复习场景，系统梳理并构建了覆盖**操作系统、数据结构、计算机组成原理与计算机网络**四门核心课程的知识图谱，共关联 **668 个知识点**与 **1,500+ 道真题及模拟题**。

### 系统功能与学习闭环

使用 React 实现了知识图谱浏览、在线答题、错因诊断、知识点关联、个性化组卷与学习档案等功能，并围绕复习痛点设计了完整的学习闭环：

- **题目 → 错误原因 → 关联知识点 → 针对性训练**：根据每次答题表现定位薄弱环节，自动生成强化训练任务，减少盲目刷题。`,
        1,
        now,
        now
      ),

    db
      .prepare(
        `INSERT OR IGNORE INTO projects
          (slug, title, year, category, summary, stack, cover, demo_url, github_url, body, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        'pecs-llm-engine',
        '大模型长链路检索重排与闭环校验系统',
        '2026',
        '全栈',
        '中国大学生计算机设计大赛国家级三等奖项目。采用 Node.js 与 Python 跨语言解耦架构，实现动态混合重排检索与 PECS 状态机闭环校验，首次 Token 响应 < 1.5s。',
        'Node.js · Python · 动态混合重排 · PECS 状态机',
        '',
        '',
        '',
        `### 跨语言解耦架构

针对大模型长链路推理易坍缩以及并发请求阻塞的问题，主导设计了 **Node.js 与 Python 跨语言解耦架构**，实现核心算法计算与高并发 I/O 调度的运行时隔离。

### 检索重排与闭环校验

- **动态混合重排检索算法**：融合语义距离、访问频次惩罚与时间衰减因子，有效缓解长上下文信息衰减难题。
- **PECS 有限状态机闭环控制协议**：通过独立校验环节与 3 轮重试机制显著降低内容幻觉，提升输出稳定性。

### 上线成效

系统首次 Token 响应时延控制在 **1.5 秒以内**，已完成完整开发并上线运行，项目获**中国大学生计算机设计大赛国家级三等奖**。`,
        2,
        now,
        now
      ),

    db
      .prepare(
        `INSERT OR IGNORE INTO projects
          (slug, title, year, category, summary, stack, cover, demo_url, github_url, body, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        'ultragcn-submodular',
        '图神经网络推荐系统次模优化研究',
        '2026',
        '科研',
        '运用次模函数优化理论改进 UltraGCN 的核心节点采样与聚合模块，有效提升推荐结果多样性与 Recall / Coverage 表现，相关论文在投 IEEE TKDE（CCF A）。',
        'Python · PyTorch · GNN · 次模函数优化',
        '',
        '',
        '',
        `### 核心工作

在 2025 年 9 月至 2026 年 9 月期间与导师合作，担任核心代码实现与实验验证人员，将**次模函数优化理论**引入图神经网络推荐模型 UltraGCN 的采样与聚合模块。

### 方法与实验效果

- 设计基于次模选择策略的节点采样方法，在保持推荐准确度的前提下显著改善推荐结果的同质化问题。
- 与多种基准模型对比，在 **Recall** 与 **Coverage** 两项核心指标上均保持领先表现。

### 论文进展

相关研究成果论文目前正投递于 **IEEE Transactions on Knowledge and Data Engineering (TKDE)**（CCF A 类期刊）。`,
        3,
        now,
        now
      ),

    db
      .prepare(
        `INSERT OR IGNORE INTO notes
          (slug, title, date, topic, summary, body, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        'hello-space',
        '把项目、科研和日常放在同一个地方',
        '2026.12',
        '随想',
        '搭起这个个人主页的一点想法：不止放简历里的成果，也留给平时随手记录的碎片。',
        `一直想有一个属于自己的地方，既不用像简历那样把所有经历压缩在一页 A4 纸里，也不必像社交平台那样被算法推着更新。

这里会慢慢放进我正在做的算法实验、自己写的小工具，还有一些生活里随手拍下的照片与零散记录。随时打开 \`/admin\` 就能写一篇新随笔，结构轻一点，反而更容易长期记下去。`,
        now,
        now
      ),

    db
      .prepare(
        `INSERT OR IGNORE INTO notes
          (slug, title, date, topic, summary, body, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        'building-zhijing-408',
        '做「智镜 408」时关于知识图谱与错题闭环的几点笔记',
        '2026.09',
        '制作',
        '整理 668 个 408 知识点与 1,500+ 道题目的过程中，如何把“错题本”真正做成定位薄弱点的闭环系统。',
        `复习计算机 408 时最常见的问题不是题不够多，而是**做错了一道题之后，很难立刻看清背后到底是哪个前置知识点没打牢**。

在做「智镜 408」时，最花时间但最有价值的步骤其实是底层知识图谱的颗粒度划分——把操作系统、数据结构、计组、计网拆成 668 个节点并与题目建立多对多关联。一旦底层关系理顺了，后面的错因诊断、薄弱点定位和个性化组卷就都能自然串成一个闭环。`,
        now,
        now
      ),
  ];

  defaultProfile.photos.forEach((photo, idx) => {
    statements.push(
      db
        .prepare(
          `INSERT INTO photos (title, place, date, note, src, images, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(photo.title, photo.place, photo.date, photo.note, photo.src, JSON.stringify([photo.src]), idx + 1, now)
    );
  });

  statements.push(
    db
      .prepare(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      )
      .bind('seeded', '1')
  );

  await db.batch(statements);
}

export async function getSetting(env: CloudflareEnv, key: string): Promise<string | null> {
  const db = await ensureDb(env);
  const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>();
  return row ? row.value : null;
}

export async function setSetting(env: CloudflareEnv, key: string, value: string): Promise<void> {
  const db = await ensureDb(env);
  await db
    .prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
    )
    .bind(key, value)
    .run();
}

export async function getProfile(env: CloudflareEnv): Promise<SiteProfile> {
  const raw = await getSetting(env, 'profile_json');
  if (!raw) {
    return {
      name: defaultProfile.name,
      englishName: defaultProfile.englishName,
      avatar: defaultProfile.avatar,
      city: defaultProfile.city,
      shortBio: defaultProfile.shortBio,
      email: defaultProfile.email,
      siteTitle: defaultProfile.siteTitle,
      siteDescription: defaultProfile.siteDescription,
      intro: defaultProfile.intro,
      updates: defaultProfile.updates,
      lifeRows: defaultProfile.lifeRows,
      experience: defaultProfile.experience,
      toolbox: defaultProfile.toolbox,
      links: defaultProfile.links,
      lastUpdated: defaultProfile.lastUpdated,
    };
  }
  return JSON.parse(raw) as SiteProfile;
}

export async function saveProfile(env: CloudflareEnv, next: Partial<SiteProfile>): Promise<SiteProfile> {
  const current = await getProfile(env);
  const merged: SiteProfile = {
    ...current,
    ...next,
    lastUpdated: currentYearMonth(),
  };
  if (!next.siteTitle && next.name) {
    merged.siteTitle = `${merged.name} — 个人主页`;
  }
  await setSetting(env, 'profile_json', JSON.stringify(merged));
  return merged;
}

async function touchLastUpdated(env: CloudflareEnv): Promise<void> {
  const current = await getProfile(env);
  const ym = currentYearMonth();
  if (current.lastUpdated !== ym) {
    current.lastUpdated = ym;
    await setSetting(env, 'profile_json', JSON.stringify(current));
  }
}

/* ---------- Notes CRUD ---------- */

function mapNoteRow(row: Record<string, unknown>): NoteRecord {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    date: String(row.date),
    topic: String(row.topic),
    summary: String(row.summary),
    body: String(row.body),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listNotes(env: CloudflareEnv): Promise<NoteRecord[]> {
  const db = await ensureDb(env);
  const { results } = await db
    .prepare('SELECT * FROM notes ORDER BY date DESC, id DESC')
    .all<Record<string, unknown>>();
  return (results || []).map(mapNoteRow);
}

export async function getNoteBySlug(env: CloudflareEnv, slug: string): Promise<NoteRecord | null> {
  const db = await ensureDb(env);
  const row = await db.prepare('SELECT * FROM notes WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
  return row ? mapNoteRow(row) : null;
}

export async function getNoteById(env: CloudflareEnv, id: number): Promise<NoteRecord | null> {
  const db = await ensureDb(env);
  const row = await db.prepare('SELECT * FROM notes WHERE id = ?').bind(id).first<Record<string, unknown>>();
  return row ? mapNoteRow(row) : null;
}

export interface NoteInput {
  title: string;
  slug?: string;
  date?: string;
  topic?: string;
  summary?: string;
  body: string;
}

export async function createNote(env: CloudflareEnv, input: NoteInput): Promise<NoteRecord> {
  const db = await ensureDb(env);
  const now = nowIso();
  const baseSlug = makeSlug(input.slug, 'note');
  const slug = await ensureUniqueSlug(db, 'notes', baseSlug);
  const title = input.title.trim();
  const date = (input.date || currentYearMonth()).trim();
  const topic = (input.topic || '生活').trim();
  const body = (input.body || '').trim();
  const summary =
    (input.summary || '').trim() ||
    body.replace(/[#>*`_\-\n]+/g, ' ').trim().slice(0, 90);

  const result = await db
    .prepare(
      `INSERT INTO notes (slug, title, date, topic, summary, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(slug, title, date, topic, summary, body, now, now)
    .run();

  await touchLastUpdated(env);
  const insertedId = Number(result.meta?.last_row_id);
  const created = insertedId ? await getNoteById(env, insertedId) : await getNoteBySlug(env, slug);
  return created!;
}

export async function updateNote(env: CloudflareEnv, id: number, input: Partial<NoteInput>): Promise<NoteRecord | null> {
  const existing = await getNoteById(env, id);
  if (!existing) return null;

  const db = await ensureDb(env);
  const slug =
    input.slug !== undefined && input.slug.trim() !== '' && input.slug.trim() !== existing.slug
      ? await ensureUniqueSlug(db, 'notes', makeSlug(input.slug, 'note'), id)
      : existing.slug;

  const title = (input.title ?? existing.title).trim();
  const date = (input.date ?? existing.date).trim();
  const topic = (input.topic ?? existing.topic).trim();
  const body = (input.body ?? existing.body).trim();
  const summary = (input.summary ?? existing.summary).trim();

  await db
    .prepare(
      `UPDATE notes SET slug = ?, title = ?, date = ?, topic = ?, summary = ?, body = ?, updated_at = ? WHERE id = ?`
    )
    .bind(slug, title, date, topic, summary, body, nowIso(), id)
    .run();

  await touchLastUpdated(env);
  return getNoteById(env, id);
}

export async function deleteNote(env: CloudflareEnv, id: number): Promise<boolean> {
  const db = await ensureDb(env);
  const result = await db.prepare('DELETE FROM notes WHERE id = ?').bind(id).run();
  if (Number(result.meta?.changes || 0) > 0) {
    await touchLastUpdated(env);
    return true;
  }
  return false;
}

/* ---------- Projects CRUD ---------- */

function mapProjectRow(row: Record<string, unknown>): ProjectRecord {
  return {
    id: Number(row.id),
    slug: String(row.slug),
    title: String(row.title),
    year: String(row.year),
    category: String(row.category),
    summary: String(row.summary),
    stack: String(row.stack),
    cover: String(row.cover),
    demoUrl: String(row.demo_url),
    githubUrl: String(row.github_url),
    body: String(row.body),
    sortOrder: Number(row.sort_order),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listProjects(env: CloudflareEnv): Promise<ProjectRecord[]> {
  const db = await ensureDb(env);
  const { results } = await db
    .prepare('SELECT * FROM projects ORDER BY sort_order ASC, year DESC, id DESC')
    .all<Record<string, unknown>>();
  return (results || []).map(mapProjectRow);
}

export async function getProjectBySlug(env: CloudflareEnv, slug: string): Promise<ProjectRecord | null> {
  const db = await ensureDb(env);
  const row = await db.prepare('SELECT * FROM projects WHERE slug = ?').bind(slug).first<Record<string, unknown>>();
  return row ? mapProjectRow(row) : null;
}

export async function getProjectById(env: CloudflareEnv, id: number): Promise<ProjectRecord | null> {
  const db = await ensureDb(env);
  const row = await db.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first<Record<string, unknown>>();
  return row ? mapProjectRow(row) : null;
}

export interface ProjectInput {
  title: string;
  slug?: string;
  year?: string;
  category?: string;
  summary?: string;
  stack?: string;
  cover?: string;
  demoUrl?: string;
  githubUrl?: string;
  body?: string;
  sortOrder?: number;
}

export async function createProject(env: CloudflareEnv, input: ProjectInput): Promise<ProjectRecord> {
  const db = await ensureDb(env);
  const now = nowIso();
  const slug = await ensureUniqueSlug(db, 'projects', makeSlug(input.slug || input.title, 'project'));
  const title = input.title.trim();
  const year = (input.year || String(new Date().getFullYear())).trim();
  const category = (input.category || '网页').trim();
  const summary = (input.summary || '').trim();
  const stack = (input.stack || '').trim();
  const cover = (input.cover || '').trim();
  const demoUrl = (input.demoUrl || '').trim();
  const githubUrl = (input.githubUrl || '').trim();
  const body = (input.body || '').trim();
  const sortOrder = Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 10;

  const result = await db
    .prepare(
      `INSERT INTO projects
        (slug, title, year, category, summary, stack, cover, demo_url, github_url, body, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(slug, title, year, category, summary, stack, cover, demoUrl, githubUrl, body, sortOrder, now, now)
    .run();

  await touchLastUpdated(env);
  const insertedId = Number(result.meta?.last_row_id);
  const created = insertedId ? await getProjectById(env, insertedId) : await getProjectBySlug(env, slug);
  return created!;
}

export async function updateProject(
  env: CloudflareEnv,
  id: number,
  input: Partial<ProjectInput>
): Promise<ProjectRecord | null> {
  const existing = await getProjectById(env, id);
  if (!existing) return null;

  const db = await ensureDb(env);
  const slug =
    input.slug !== undefined && input.slug.trim() !== '' && input.slug.trim() !== existing.slug
      ? await ensureUniqueSlug(db, 'projects', makeSlug(input.slug, 'project'), id)
      : existing.slug;

  await db
    .prepare(
      `UPDATE projects
       SET slug = ?, title = ?, year = ?, category = ?, summary = ?, stack = ?, cover = ?,
           demo_url = ?, github_url = ?, body = ?, sort_order = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      slug,
      (input.title ?? existing.title).trim(),
      (input.year ?? existing.year).trim(),
      (input.category ?? existing.category).trim(),
      (input.summary ?? existing.summary).trim(),
      (input.stack ?? existing.stack).trim(),
      (input.cover ?? existing.cover).trim(),
      (input.demoUrl ?? existing.demoUrl).trim(),
      (input.githubUrl ?? existing.githubUrl).trim(),
      (input.body ?? existing.body).trim(),
      input.sortOrder !== undefined ? Number(input.sortOrder) : existing.sortOrder,
      nowIso(),
      id
    )
    .run();

  await touchLastUpdated(env);
  return getProjectById(env, id);
}

export async function deleteProject(env: CloudflareEnv, id: number): Promise<boolean> {
  const db = await ensureDb(env);
  const result = await db.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
  if (Number(result.meta?.changes || 0) > 0) {
    await touchLastUpdated(env);
    return true;
  }
  return false;
}

/* ---------- Photos CRUD ---------- */

function parsePhotoImages(rawImages: unknown, fallbackSrc: string): string[] {
  const cleanSrc = fallbackSrc.trim();
  if (typeof rawImages === 'string' && rawImages.trim()) {
    try {
      const parsed = JSON.parse(rawImages);
      if (Array.isArray(parsed)) {
        const list = parsed
          .map((item) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean);
        if (list.length > 0) return list;
      }
    } catch {
      // ignore invalid JSON and fallback to single src
    }
  }
  return cleanSrc ? [cleanSrc] : [];
}

function normalizePhotoImages(images?: string[], fallbackSrc?: string): string[] {
  if (Array.isArray(images)) {
    const cleaned = images
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
    if (cleaned.length > 0) return cleaned;
  }
  const single = (fallbackSrc || '').trim();
  return single ? [single] : [];
}

function mapPhotoRow(row: Record<string, unknown>): PhotoRecord {
  const fallbackSrc = String(row.src || '').trim();
  const images = parsePhotoImages(row.images, fallbackSrc);
  return {
    id: Number(row.id),
    title: String(row.title),
    place: String(row.place),
    date: String(row.date),
    note: String(row.note),
    src: images[0] || fallbackSrc,
    images,
    sortOrder: Number(row.sort_order),
    createdAt: String(row.created_at),
  };
}

export async function listPhotos(env: CloudflareEnv): Promise<PhotoRecord[]> {
  const db = await ensureDb(env);
  const { results } = await db
    .prepare('SELECT * FROM photos ORDER BY sort_order ASC, id DESC')
    .all<Record<string, unknown>>();
  return (results || []).map(mapPhotoRow);
}

export async function getPhotoById(env: CloudflareEnv, id: number): Promise<PhotoRecord | null> {
  const db = await ensureDb(env);
  const row = await db.prepare('SELECT * FROM photos WHERE id = ?').bind(id).first<Record<string, unknown>>();
  return row ? mapPhotoRow(row) : null;
}

export interface PhotoInput {
  title: string;
  place?: string;
  date?: string;
  note?: string;
  src?: string;
  images?: string[];
  sortOrder?: number;
}

export async function createPhoto(env: CloudflareEnv, input: PhotoInput): Promise<PhotoRecord> {
  const images = normalizePhotoImages(input.images, input.src);
  if (images.length === 0) {
    throw new Error('请至少上传一张照片');
  }

  const db = await ensureDb(env);
  const minRow = await db
    .prepare('SELECT MIN(sort_order) AS min_order FROM photos')
    .first<{ min_order: number | null }>();
  const defaultOrder = minRow && minRow.min_order !== null ? Number(minRow.min_order) - 1 : 1;

  const result = await db
    .prepare(
      `INSERT INTO photos (title, place, date, note, src, images, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.title.trim(),
      (input.place || '').trim(),
      (input.date || currentYearMonth()).trim(),
      (input.note || '').trim(),
      images[0],
      JSON.stringify(images),
      input.sortOrder !== undefined ? Number(input.sortOrder) : defaultOrder,
      nowIso()
    )
    .run();

  await touchLastUpdated(env);
  return (await getPhotoById(env, Number(result.meta?.last_row_id)))!;
}

export async function updatePhoto(
  env: CloudflareEnv,
  id: number,
  input: Partial<PhotoInput>
): Promise<PhotoRecord | null> {
  const existing = await getPhotoById(env, id);
  if (!existing) return null;

  let nextImages = existing.images;
  if (input.images !== undefined) {
    nextImages = normalizePhotoImages(input.images);
    if (nextImages.length === 0) {
      throw new Error('每组随拍至少保留一张照片');
    }
  } else if (input.src !== undefined && input.src.trim()) {
    const cleanSrc = input.src.trim();
    nextImages = existing.images.length > 1 ? [cleanSrc, ...existing.images.slice(1)] : [cleanSrc];
  }

  const db = await ensureDb(env);
  await db
    .prepare(
      `UPDATE photos SET title = ?, place = ?, date = ?, note = ?, src = ?, images = ?, sort_order = ? WHERE id = ?`
    )
    .bind(
      (input.title ?? existing.title).trim(),
      (input.place ?? existing.place).trim(),
      (input.date ?? existing.date).trim(),
      (input.note ?? existing.note).trim(),
      nextImages[0],
      JSON.stringify(nextImages),
      input.sortOrder !== undefined ? Number(input.sortOrder) : existing.sortOrder,
      id
    )
    .run();

  await touchLastUpdated(env);
  return getPhotoById(env, id);
}

export async function deletePhoto(env: CloudflareEnv, id: number): Promise<boolean> {
  const db = await ensureDb(env);
  const result = await db.prepare('DELETE FROM photos WHERE id = ?').bind(id).run();
  if (Number(result.meta?.changes || 0) > 0) {
    await touchLastUpdated(env);
    return true;
  }
  return false;
}

/* ---------- Sessions ---------- */

export async function createSessionRecord(
  env: CloudflareEnv,
  token: string,
  expiresAt: number
): Promise<void> {
  const db = await ensureDb(env);
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()),
    db.prepare('INSERT INTO sessions (token, expires_at) VALUES (?, ?)').bind(token, expiresAt),
  ]);
}

export async function isSessionValid(env: CloudflareEnv, token: string): Promise<boolean> {
  if (!token) return false;
  const db = await ensureDb(env);
  const row = await db
    .prepare('SELECT expires_at FROM sessions WHERE token = ?')
    .bind(token)
    .first<{ expires_at: number }>();
  if (!row) return false;
  if (Number(row.expires_at) < Date.now()) {
    await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
    return false;
  }
  return true;
}

export async function deleteSessionRecord(env: CloudflareEnv, token: string): Promise<void> {
  if (!token) return;
  const db = await ensureDb(env);
  await db.prepare('DELETE FROM sessions WHERE token = ?').bind(token).run();
}
