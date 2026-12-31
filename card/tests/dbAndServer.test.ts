import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { io as ioClient, Socket } from 'socket.io-client';
import {
  DEFAULT_DECK_1_COUNTS,
  DEFAULT_DECK_2_COUNTS,
  DEFAULT_DECK_3_COUNTS,
} from '../src/data/cards';
import { GameState } from '../src/types/game';

type DbModule = typeof import('../server/db');
type ServerModule = typeof import('../server/index');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'grimoire-duel-test-'));
const tempDbPath = path.join(tempDir, 'test-db.sqlite');

let dbMod: DbModule;
let serverApp: ReturnType<ServerModule['createServerApp']>;
let baseUrl = '';
const openSockets = new Set<Socket>();

function connectSocket(): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
    });
    openSockets.add(socket);
    const timer = setTimeout(() => reject(new Error('Socket connect timeout')), 3000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function closeSocket(socket: Socket | undefined) {
  if (!socket) return;
  openSockets.delete(socket);
  if (socket.connected) {
    socket.disconnect();
  } else {
    socket.close();
  }
}

function emitWithAck<T = Record<string, unknown>>(
  socket: Socket,
  event: string,
  payload: unknown
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Ack timeout for ${event}`)), 3000);
    socket.emit(event, payload, (res: T) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

function waitForEvent<T = unknown>(socket: Socket, event: string, predicate?: (data: T) => boolean): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timeout waiting for ${event}`));
    }, 3000);
    const handler = (data: T) => {
      if (!predicate || predicate(data)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(data);
      }
    };
    socket.on(event, handler);
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('dbAndServer', () => {
  before(async () => {
    process.env.NODE_ENV = 'test';
    process.env.CARD_DB_PATH = tempDbPath;

    dbMod = await import('../server/db');
    const serverMod = await import('../server/index');
    serverApp = serverMod.createServerApp({ quizTimeoutMs: 120 });

    await new Promise<void>((resolve) => {
      serverApp.httpServer.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = serverApp.httpServer.address();
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    for (const s of openSockets) {
      s.disconnect();
    }
    openSockets.clear();
    if (serverApp) {
      await serverApp.close();
    }
    try {
      dbMod?.db.close();
    } catch {
      // Ignore if already closed
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('R2-DB & B3 & B8: HTTP API, Auth, Session TTL, and Deck CRUD', () => {
    it('serves /api/health and returns JSON 400 for malformed JSON bodies', async () => {
      const healthRes = await fetch(`${baseUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      assert.deepEqual(await healthRes.json(), { ok: true });

      const badJsonRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"username": "alice",',
      });
      assert.equal(badJsonRes.status, 400);
      assert.ok(badJsonRes.headers.get('content-type')?.includes('application/json'));
      const badBody = (await badJsonRes.json()) as { ok: boolean; error: string };
      assert.equal(badBody.ok, false);
    });

    it('supports register, login, logout, and rejects expired 30-day sessions', async () => {
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'tester1', password: 'secret' }),
      });
      assert.equal(regRes.status, 200);
      const regJson = (await regRes.json()) as { ok: boolean; token: string; user: { id: number; username: string } };
      assert.equal(regJson.ok, true);
      assert.ok(regJson.token);

      const meRes = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${regJson.token}` },
      });
      assert.equal(meRes.status, 200);
      assert.equal((await meRes.json()).user.username, 'tester1');

      const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'tester1', password: 'wrong' }),
      });
      assert.equal(badLogin.status, 401);

      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'tester1', password: 'secret' }),
      });
      assert.equal(loginRes.status, 200);
      const loginJson = (await loginRes.json()) as { ok: boolean; token: string };
      assert.equal(loginJson.ok, true);

      // Logout invalidates the first token
      const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${regJson.token}` },
      });
      assert.equal(logoutRes.status, 200);
      const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${regJson.token}` },
      });
      assert.equal(meAfterLogout.status, 401);

      // Expired 30-day session is rejected
      dbMod.db
        .prepare(`UPDATE sessions SET created_at = datetime('now', '-31 days'), expires_at = datetime('now', '-1 day') WHERE token = ?`)
        .run(loginJson.token);
      assert.equal(dbMod.getUserByToken(loginJson.token), null);
      const meExpired = await fetch(`${baseUrl}/api/auth/me`, {
        headers: { Authorization: `Bearer ${loginJson.token}` },
      });
      assert.equal(meExpired.status, 401);
    });

    it('upserts, lists, deletes deck1/deck2/deck3 and validates deck.name strictly', async () => {
      const regRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'deckbuilder', password: 'secret' }),
      });
      const { token } = (await regRes.json()) as { token: string };
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      };

      // Invalid deck.name cases (non-string, empty, >40 chars)
      for (const badName of [123, null, '   ', 'x'.repeat(41)]) {
        const res = await fetch(`${baseUrl}/api/decks`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ name: badName, deckId: 'deck3', cards: DEFAULT_DECK_3_COUNTS }),
        });
        assert.equal(res.status, 400);
      }

      // Save deck1, deck2, deck3
      const savedIds: string[] = [];
      for (const [deckId, cards] of [
        ['deck1', DEFAULT_DECK_1_COUNTS],
        ['deck2', DEFAULT_DECK_2_COUNTS],
        ['deck3', DEFAULT_DECK_3_COUNTS],
      ] as const) {
        const res = await fetch(`${baseUrl}/api/decks`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ name: `My ${deckId}`, deckId, cards }),
        });
        assert.equal(res.status, 200);
        const body = (await res.json()) as { ok: boolean; deck: { id: string; deckId: string } };
        assert.equal(body.ok, true);
        assert.equal(body.deck.deckId, deckId);
        savedIds.push(body.deck.id);
      }

      const listRes = await fetch(`${baseUrl}/api/decks`, { headers });
      assert.equal(listRes.status, 200);
      const listBody = (await listRes.json()) as { decks: { id: string; deckId: string }[] };
      assert.equal(listBody.decks.length, 3);
      assert.ok(listBody.decks.some((d) => d.deckId === 'deck3'));

      const delRes = await fetch(`${baseUrl}/api/decks/${savedIds[2]}`, {
        method: 'DELETE',
        headers,
      });
      assert.equal(delRes.status, 200);

      const listAfterDel = (await (await fetch(`${baseUrl}/api/decks`, { headers })).json()) as {
        decks: { id: string }[];
      };
      assert.equal(listAfterDel.decks.length, 2);
    });
  });

  describe('R2-Sec & B8 & B9: Socket sanitization, hardening, quiz timeout, and room lifecycle', () => {
    it('sanitizes opponent hand/deck and quiz.correctIndex without mutating server room.state', async () => {
      const p0 = await connectSocket();
      const p1 = await connectSocket();

      try {
        const createRes = await emitWithAck<{ ok: boolean; roomId: string }>(p0, 'create_room', {
          name: 'Alice',
          deckId: 'deck3',
        });
        assert.equal(createRes.ok, true);
        const roomId = createRes.roomId;

        const p0StatePromise = waitForEvent<GameState>(p0, 'game_state');
        const p1StatePromise = waitForEvent<GameState>(p1, 'game_state');
        const joinRes = await emitWithAck<{ ok: boolean }>(p1, 'join_room', {
          roomId,
          name: 'Bob',
          deckId: 'deck1',
        });
        assert.equal(joinRes.ok, true);

        const [s0, s1] = await Promise.all([p0StatePromise, p1StatePromise]);
        assert.ok(s0.players[0].deck.every((c) => c.defId !== 'hidden'));
        assert.ok(s0.players[1].hand.every((c) => c.defId === 'hidden'));
        assert.ok(s0.players[1].deck.every((c) => c.defId === 'hidden'));

        assert.ok(s1.players[1].deck.every((c) => c.defId !== 'hidden'));
        assert.ok(s1.players[0].hand.every((c) => c.defId === 'hidden'));
        assert.ok(s1.players[0].deck.every((c) => c.defId === 'hidden'));

        // Mutate server room state with a buffed card in p1's hand and a ready attacker for p0, then trigger quiz
        const room = serverApp.rooms.get(roomId)!;
        const serverState = room.state!;
        serverState.players[1].hand[0].manaDiscount = 1;
        serverState.players[1].hand[0].atkBuff = 2;
        serverState.players[1].hand[0].hpBuff = 2;
        const serverP1Hand0Def = serverState.players[1].hand[0].defId;

        serverState.players[0].board[0] = {
          instanceId: 'srv-beat',
          defId: 'beat',
          ownerIndex: 0,
          baseAtk: 3,
          baseHp: 3,
          atkModifier: 0,
          hpModifier: 0,
          ready: true,
          frozenNextTurn: false,
          cannotBlockThisTurn: false,
          tempAtkBuff: 0,
          tempHpBuff: 0,
          tempKeywords: [],
          grantedKeywords: [],
        };
        serverState.turnPhase = 'battle';

        const p0QuizPromise = waitForEvent<GameState>(p0, 'game_state', (st) => st.phase === 'quiz');
        const p1QuizPromise = waitForEvent<GameState>(p1, 'game_state', (st) => st.phase === 'quiz');
        p0.emit('attack', { roomId, attackerInstanceId: 'srv-beat' });

        const [q0, q1] = await Promise.all([p0QuizPromise, p1QuizPromise]);
        assert.equal(q0.quiz?.question.correctIndex, -1);
        assert.equal(q1.quiz?.question.correctIndex, -1);
        assert.equal(q0.players[1].hand[0].defId, 'hidden');
        assert.equal(q0.players[1].hand[0].manaDiscount, undefined);
        assert.equal(q0.players[1].hand[0].atkBuff, undefined);
        assert.equal(q0.players[1].hand[0].hpBuff, undefined);

        // Server state remains unmutated
        assert.ok((serverState.quiz?.question.correctIndex ?? -1) >= 0);
        assert.equal(serverState.players[1].hand[0].defId, serverP1Hand0Def);
        assert.equal(serverState.players[1].hand[0].manaDiscount, 1);

        // Wait for server quizTimeoutMs (120ms) to auto-resolve quiz cleanly
        const resolvedPromise = waitForEvent<GameState>(p0, 'game_state', (st) => st.phase === 'playing');
        const afterTimeout = await resolvedPromise;
        assert.equal(afterTimeout.quiz, null);
      } finally {
        closeSocket(p0);
        closeSocket(p1);
      }
    });

    it('rejects malformed payloads, self-join, invalid deckId, unauthorized quiz_timeout, and invalid answer_quiz', async () => {
      const p0 = await connectSocket();
      const p1 = await connectSocket();
      const outsider = await connectSocket();

      try {
        // Malformed payloads without crashing server
        p0.emit('create_room', null);
        p0.emit('join_room', 'bad');
        for (const ev of [
          'play_card',
          'resolve_pending_ability',
          'attack',
          'end_turn',
          'advance_phase',
          'answer_quiz',
          'quiz_timeout',
          'leave_room',
        ]) {
          p0.emit(ev, null);
          p0.emit(ev, []);
        }

        const badDeck = await emitWithAck<{ ok: boolean }>(p0, 'create_room', {
          name: 'Alice',
          deckId: 'deck99',
        });
        assert.equal(badDeck.ok, false);

        const roomRes = await emitWithAck<{ ok: boolean; roomId: string }>(p0, 'create_room', {
          name: 'Alice',
          deckId: 'deck1',
        });
        assert.equal(roomRes.ok, true);
        const roomId = roomRes.roomId;

        // Self-join rejected
        const selfJoin = await emitWithAck<{ ok: boolean }>(p0, 'join_room', {
          roomId,
          name: 'Alice',
          deckId: 'deck1',
        });
        assert.equal(selfJoin.ok, false);

        // Invalid deckId on join rejected
        const badJoinDeck = await emitWithAck<{ ok: boolean }>(p1, 'join_room', {
          roomId,
          name: 'Bob',
          deckId: 'invalid',
        });
        assert.equal(badJoinDeck.ok, false);

        // Valid join
        const p0Start = waitForEvent<GameState>(p0, 'game_state');
        const joinOk = await emitWithAck<{ ok: boolean }>(p1, 'join_room', {
          roomId,
          name: 'Bob',
          deckId: 'deck2',
        });
        assert.equal(joinOk.ok, true);
        await p0Start;

        // Start a quiz
        const room = serverApp.rooms.get(roomId)!;
        const state = room.state!;
        state.players[0].board[0] = {
          instanceId: 'u-0',
          defId: '1.5',
          ownerIndex: 0,
          baseAtk: 2,
          baseHp: 2,
          atkModifier: 0,
          hpModifier: 0,
          ready: true,
          frozenNextTurn: false,
          cannotBlockThisTurn: false,
          tempAtkBuff: 0,
          tempHpBuff: 0,
          tempKeywords: [],
          grantedKeywords: [],
        };
        state.turnPhase = 'battle';
        const quizOpened = waitForEvent<GameState>(p0, 'game_state', (st) => st.phase === 'quiz');
        p0.emit('attack', { roomId, attackerInstanceId: 'u-0' });
        await quizOpened;

        // Unauthorized quiz_timeout from outsider is ignored
        outsider.emit('quiz_timeout', { roomId });
        await sleep(30);
        assert.equal(state.phase, 'quiz');

        // Invalid answer_quiz (!res.ok) from wrong player or out-of-range choice does NOT emit quiz_result
        let p1GotResult = false;
        let p0GotResult = false;
        p1.once('quiz_result', () => {
          p1GotResult = true;
        });
        p0.once('quiz_result', () => {
          p0GotResult = true;
        });
        p1.emit('answer_quiz', { roomId, choiceIndex: 0 });
        p0.emit('answer_quiz', { roomId, choiceIndex: 99 });
        await sleep(40);
        assert.equal(p1GotResult, false);
        assert.equal(p0GotResult, false);

        // Wait for server timeout to clear quiz cleanly
        await waitForEvent<GameState>(p0, 'game_state', (st) => st.phase === 'playing');

        // Server still healthy
        const health = await fetch(`${baseUrl}/api/health`);
        assert.equal(health.status, 200);
      } finally {
        closeSocket(p0);
        closeSocket(p1);
        closeSocket(outsider);
      }
    });

    it('cleans up waiting/replaced rooms on leave_room & multi-room creation, and skips opponent_disconnected when match ended', async () => {
      const p0 = await connectSocket();
      const p1 = await connectSocket();

      try {
        // leave_room removes waiting room
        const r1 = await emitWithAck<{ ok: boolean; roomId: string }>(p0, 'create_room', {
          name: 'Alice',
          deckId: 'deck1',
        });
        assert.equal(r1.ok, true);
        const left = await emitWithAck<{ ok: boolean }>(p0, 'leave_room', { roomId: r1.roomId });
        assert.equal(left.ok, true);

        const joinAfterLeave = await emitWithAck<{ ok: boolean }>(p1, 'join_room', {
          roomId: r1.roomId,
          name: 'Bob',
          deckId: 'deck2',
        });
        assert.equal(joinAfterLeave.ok, false);

        // Creating a second room cleans up the first room
        const rA = await emitWithAck<{ ok: boolean; roomId: string }>(p0, 'create_room', {
          name: 'Alice',
          deckId: 'deck1',
        });
        const rB = await emitWithAck<{ ok: boolean; roomId: string }>(p0, 'create_room', {
          name: 'Alice',
          deckId: 'deck1',
        });
        assert.equal(rA.ok, true);
        assert.equal(rB.ok, true);
        assert.notEqual(rA.roomId, rB.roomId);

        const joinOldRoom = await emitWithAck<{ ok: boolean }>(p1, 'join_room', {
          roomId: rA.roomId,
          name: 'Bob',
          deckId: 'deck2',
        });
        assert.equal(joinOldRoom.ok, false);

        // Join active roomB, end match, then disconnect p1 -> p0 must NOT get opponent_disconnected
        const p0Start = waitForEvent<GameState>(p0, 'game_state');
        const joinB = await emitWithAck<{ ok: boolean }>(p1, 'join_room', {
          roomId: rB.roomId,
          name: 'Bob',
          deckId: 'deck2',
        });
        assert.equal(joinB.ok, true);
        await p0Start;

        const room = serverApp.rooms.get(rB.roomId)!;
        room.state!.phase = 'ended';
        room.state!.winnerIndex = 0;

        let gotDisconnected = false;
        p0.on('opponent_disconnected', () => {
          gotDisconnected = true;
        });

        closeSocket(p1);
        await sleep(80);
        assert.equal(gotDisconnected, false);
      } finally {
        closeSocket(p0);
        closeSocket(p1);
      }
    });
  });
});
