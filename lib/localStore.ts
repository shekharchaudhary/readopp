import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getBuiltinModule } from "node:process";
import type { DatabaseSync } from "node:sqlite";
import { ExplainerSchema, type BrandKit, type Explainer, type Job } from "./shared/schemas";
import type { StreamEvent, StreamEventInput } from "./events";
import { LOCAL_MODE, LOCAL_OWNER } from "./localMode";
import { sanitizePanelContent } from "./render/contentSafety";

const state = globalThis as typeof globalThis & { readoppLocal?: DatabaseSync };

function db() {
  if (!LOCAL_MODE || process.env.VERCEL) throw new Error("Local storage is disabled.");
  if (state.readoppLocal) return state.readoppLocal;
  const dir = process.env.READOPP_DATA_DIR || join(process.cwd(), ".readopp-data");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const { DatabaseSync } = getBuiltinModule("node:sqlite");
  const sql = new DatabaseSync(join(dir, "personal.sqlite"));
  try {
    sql.exec(`
      PRAGMA busy_timeout=5000;
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, body TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS events (
        seq INTEGER PRIMARY KEY, job TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, body TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS event_order ON events(job,seq);
      CREATE TABLE IF NOT EXISTS stories (
        id TEXT PRIMARY KEY, cache TEXT NOT NULL, created TEXT NOT NULL, body TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS story_cache ON stories(cache,created);
      CREATE TABLE IF NOT EXISTS scenes (
        story TEXT REFERENCES stories(id) ON DELETE CASCADE, section TEXT, body TEXT NOT NULL,
        PRIMARY KEY(story,section)
      );
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, body TEXT NOT NULL);
    `);
    // Import the original desktop library once, even if a story is later removed.
    const legacy = join(dir, "store.json");
    if (existsSync(legacy) && !sql.prepare("SELECT 1 FROM settings WHERE key='legacy'").get()) {
      const { explainers } = JSON.parse(readFileSync(legacy, "utf8"));
      sql.exec("BEGIN IMMEDIATE");
      const insert = sql.prepare("INSERT OR IGNORE INTO stories VALUES (?,?,?,?)");
      for (const [, entry] of explainers) {
        const story = ExplainerSchema.parse(entry);
        insert.run(story.id, "legacy:" + story.id, story.createdAt, JSON.stringify(story));
      }
      sql.exec("INSERT OR IGNORE INTO settings VALUES ('legacy','true'); COMMIT");
    }
    state.readoppLocal = sql;
    return sql;
  } catch (error) {
    sql.close();
    throw error;
  }
}

function read<T>(row?: { body?: unknown }): T | undefined {
  return row ? JSON.parse(String(row.body)) : undefined;
}

export function newJob(input: Pick<Job, "url" | "audienceLevel" | "style" | "publishingGoal" | "voiceProfileId" | "cacheKey" | "pipelineState">) {
  const now = new Date().toISOString();
  const job: Job & { userId: string } = {
    ...input, id: randomUUID(), userId: LOCAL_OWNER, status: "queued",
    createdAt: now, updatedAt: now, briefApproved: false, progress: [],
    usage: { inputTokens: 0, outputTokens: 0, calls: 0, cacheReadTokens: 0, cacheCreationTokens: 0 },
  };
  db().prepare("INSERT INTO jobs VALUES (?,?)").run(job.id, JSON.stringify(job));
  return job;
}

export function jobById(id: string) {
  return read<Job & { userId: string }>(db().prepare("SELECT body FROM jobs WHERE id=?").get(id));
}

export function patchJob(id: string, patch: Partial<Job>) {
  const job = jobById(id);
  if (!job) return;
  const next = { ...job, ...patch, id, userId: LOCAL_OWNER, updatedAt: new Date().toISOString() };
  db().prepare("UPDATE jobs SET body=? WHERE id=?").run(JSON.stringify(next), id);
  return next;
}

export function appendEvent(jobId: string, input: StreamEventInput) {
  const event = { ...input, jobId, ts: new Date().toISOString() };
  const result = db().prepare("INSERT INTO events(job,body) VALUES (?,?)").run(jobId, JSON.stringify(event));
  return { ...event, seq: Number(result.lastInsertRowid) } as StreamEvent;
}

export function eventsSince(jobId: string, after: number) {
  return db().prepare("SELECT seq,body FROM events WHERE job=? AND seq>? ORDER BY seq")
    .all(jobId, after).map(row => ({ ...read<StreamEvent>(row), seq: Number(row.seq) } as StreamEvent));
}

function decodeStory(row: { body?: unknown }) {
  const story = ExplainerSchema.parse(read(row));
  for (const panel of story.panels) panel.content = sanitizePanelContent(panel.content);
  return story;
}

export function insertStory(story: Explainer, cache: string) {
  // Cached jobs point to the existing story without undoing intervening edits.
  db().prepare("INSERT INTO stories VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING")
    .run(story.id, cache, story.createdAt, JSON.stringify(story));
}

export function hasStory(id: string) {
  return !!db().prepare("SELECT 1 FROM stories WHERE id=?").get(id);
}

export function storyById(id: string) {
  const row = db().prepare("SELECT body FROM stories WHERE id=?").get(id);
  return row && decodeStory(row);
}

export function cachedStory(cache: string) {
  const row = db().prepare("SELECT body FROM stories WHERE cache=? ORDER BY created DESC LIMIT 1").get(cache);
  return row && decodeStory(row);
}

export function latestStories(limit: number) {
  return db().prepare("SELECT body FROM stories ORDER BY created DESC LIMIT ?").all(limit).map(decodeStory);
}

export function patchStory(id: string, patch: Partial<Pick<Explainer, "template" | "socialPack" | "panels">>, version?: string) {
  const story = storyById(id);
  if (!story) return;
  const previous = story.updatedAt ?? story.createdAt;
  if (version && previous !== version) return;
  const updatedAt = new Date(Math.max(Date.now(), Date.parse(previous) + 1)).toISOString();
  const next = { ...story, ...patch, updatedAt };
  const result = db().prepare(`UPDATE stories SET body=? WHERE id=?
    AND coalesce(json_extract(body,'$.updatedAt'),json_extract(body,'$.createdAt'))=?`)
    .run(JSON.stringify(next), id, previous);
  if (result.changes) return next;
}

export function removeStory(id: string) {
  return db().prepare("DELETE FROM stories WHERE id=?").run(id).changes === 1;
}

export function brandKit() {
  return read<BrandKit>(db().prepare("SELECT body FROM settings WHERE key='brand'").get()) ?? null;
}

export function saveBrand(patch: Partial<BrandKit>) {
  const brandKit = { ...patch, updatedAt: new Date().toISOString() };
  db().prepare("INSERT OR REPLACE INTO settings VALUES ('brand',?)").run(JSON.stringify(brandKit));
  return { ok: true as const, brandKit };
}

export function getScene(id: string, section: string) {
  return read<{ scene: unknown; updatedAt: string }>(
    db().prepare("SELECT body FROM scenes WHERE story=? AND section=?").get(id, section)
  ) ?? null;
}

export function saveScene(id: string, section: string, scene: unknown) {
  db().prepare("INSERT OR REPLACE INTO scenes VALUES (?,?,?)")
    .run(id, section, JSON.stringify({ scene, updatedAt: new Date().toISOString() }));
}

export function deleteScene(id: string, section: string) {
  db().prepare("DELETE FROM scenes WHERE story=? AND section=?").run(id, section);
}
