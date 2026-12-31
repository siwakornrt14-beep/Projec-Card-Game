import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CustomDeck, DeckId } from '../src/types/game';
import { isValidDeckId, validateDeckCardsMap } from '../src/utils/gameRules';

export { validateDeckCardsMap };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.CARD_DB_PATH?.trim() || path.join(__dirname, 'db.sqlite');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL DEFAULT (datetime('now', '+30 days'))
  );

  CREATE TABLE IF NOT EXISTS decks (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    deck_id TEXT NOT NULL CHECK (deck_id IN ('deck1', 'deck2', 'deck3')),
    cards_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Migrate existing decks table if it still has old CHECK (deck_id IN ('deck1', 'deck2'))
const decksTableMeta = db
  .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'decks'")
  .get() as { sql?: string } | undefined;
if (decksTableMeta?.sql && !decksTableMeta.sql.includes("'deck3'")) {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    CREATE TABLE decks_new (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      deck_id TEXT NOT NULL CHECK (deck_id IN ('deck1', 'deck2', 'deck3')),
      cards_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO decks_new (id, user_id, name, deck_id, cards_json, updated_at)
      SELECT id, user_id, name, deck_id, cards_json, updated_at FROM decks;
    DROP TABLE decks;
    ALTER TABLE decks_new RENAME TO decks;
    PRAGMA foreign_keys = ON;
  `);
}

// Ensure existing sessions table has expires_at column and backfill if missing
const sessionCols = db.prepare('PRAGMA table_info(sessions)').all() as { name: string }[];
if (!sessionCols.some((c) => c.name === 'expires_at')) {
  db.exec(`ALTER TABLE sessions ADD COLUMN expires_at TEXT`);
  db.exec(`UPDATE sessions SET expires_at = datetime(created_at, '+30 days') WHERE expires_at IS NULL`);
}

export function pruneExpiredSessions(): void {
  db.prepare(
    `DELETE FROM sessions
     WHERE datetime(created_at) <= datetime('now', '-30 days')
        OR (expires_at IS NOT NULL AND datetime(expires_at) <= datetime('now'))`
  ).run();
}

pruneExpiredSessions();

function hashPassword(password: string, salt?: string): string {
  const actualSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return `${actualSalt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, hash] = storedHash.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export interface AuthUser {
  id: number;
  username: string;
}

export function registerUser(username: string, password: string): { ok: true; user: AuthUser; token: string } | { ok: false; error: string } {
  if (typeof username !== 'string' || typeof password !== 'string') {
    return { ok: false, error: 'ข้อมูลผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }
  const cleanName = username.trim();
  if (cleanName.length < 2 || cleanName.length > 24) {
    return { ok: false, error: 'ชื่อผู้ใช้ต้องมีความยาว 2-24 ตัวอักษร' };
  }
  if (password.length < 4) {
    return { ok: false, error: 'รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร' };
  }

  pruneExpiredSessions();

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(cleanName) as { id: number } | undefined;
  if (existing) {
    return { ok: false, error: 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว' };
  }

  const pwHash = hashPassword(password);
  const info = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(cleanName, pwHash);
  const userId = Number(info.lastInsertRowid);
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(
    `INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))`
  ).run(token, userId);

  return { ok: true, user: { id: userId, username: cleanName }, token };
}

export function loginUser(username: string, password: string): { ok: true; user: AuthUser; token: string } | { ok: false; error: string } {
  if (typeof username !== 'string' || typeof password !== 'string') {
    return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }
  pruneExpiredSessions();
  const cleanName = username.trim();
  const row = db
    .prepare('SELECT id, username, password_hash FROM users WHERE username = ?')
    .get(cleanName) as { id: number; username: string; password_hash: string } | undefined;

  if (!row || !verifyPassword(password, row.password_hash)) {
    return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
  }

  const token = crypto.randomBytes(32).toString('hex');
  db.prepare(
    `INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))`
  ).run(token, row.id);
  return { ok: true, user: { id: row.id, username: row.username }, token };
}

export function getUserByToken(token: string): AuthUser | null {
  if (typeof token !== 'string' || !token) return null;
  pruneExpiredSessions();
  const row = db
    .prepare(
      `SELECT u.id, u.username
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?
         AND datetime(s.created_at) > datetime('now', '-30 days')
         AND (s.expires_at IS NULL OR datetime(s.expires_at) > datetime('now'))`
    )
    .get(token) as AuthUser | undefined;
  return row ?? null;
}

export function logoutToken(token: string): void {
  if (typeof token !== 'string' || !token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function listUserDecks(userId: number): CustomDeck[] {
  const rows = db
    .prepare('SELECT id, name, deck_id, cards_json FROM decks WHERE user_id = ? ORDER BY updated_at DESC')
    .all(userId) as { id: string; name: string; deck_id: DeckId; cards_json: string }[];

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    deckId: r.deck_id,
    cards: JSON.parse(r.cards_json) as Record<string, number>,
    isPreset: false,
  }));
}

export function upsertUserDeck(
  userId: number,
  deck: { id?: string; name: unknown; deckId: unknown; cards: Record<string, number> }
): { ok: true; deck: CustomDeck } | { ok: false; error: string } {
  if (!deck || typeof deck !== 'object' || Array.isArray(deck)) {
    return { ok: false, error: 'ข้อมูลเด็คไม่ถูกต้อง' };
  }
  if (typeof deck.name !== 'string') {
    return { ok: false, error: 'ชื่อเด็คต้องเป็นข้อความ' };
  }
  const cleanName = deck.name.trim();
  if (!cleanName) return { ok: false, error: 'กรุณากรอกชื่อเด็ค' };
  if (cleanName.length > 40) {
    return { ok: false, error: 'ชื่อเด็คต้องไม่เกิน 40 ตัวอักษร' };
  }
  if (!isValidDeckId(deck.deckId)) {
    return { ok: false, error: 'ประเภทเด็คไม่ถูกต้อง' };
  }
  const cardErr = validateDeckCardsMap(deck.deckId, deck.cards);
  if (cardErr) return { ok: false, error: cardErr };

  const id = typeof deck.id === 'string' && deck.id && !deck.id.startsWith('preset-') ? deck.id : `deck-${crypto.randomUUID()}`;
  const cardsJson = JSON.stringify(deck.cards);

  const existing = db.prepare('SELECT user_id FROM decks WHERE id = ?').get(id) as { user_id: number } | undefined;
  if (existing) {
    if (existing.user_id !== userId) {
      return { ok: false, error: 'ไม่มีสิทธิ์แก้ไขเด็คนี้' };
    }
    db.prepare(
      `UPDATE decks SET name = ?, deck_id = ?, cards_json = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
    ).run(cleanName, deck.deckId, cardsJson, id, userId);
  } else {
    db.prepare(
      `INSERT INTO decks (id, user_id, name, deck_id, cards_json) VALUES (?, ?, ?, ?, ?)`
    ).run(id, userId, cleanName, deck.deckId, cardsJson);
  }

  return {
    ok: true,
    deck: {
      id,
      name: cleanName,
      deckId: deck.deckId,
      cards: deck.cards,
      isPreset: false,
    },
  };
}

export function deleteUserDeck(userId: number, deckId: string): boolean {
  const info = db.prepare('DELETE FROM decks WHERE id = ? AND user_id = ?').run(deckId, userId);
  return Number(info.changes) > 0;
}
