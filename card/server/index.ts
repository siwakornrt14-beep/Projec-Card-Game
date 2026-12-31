import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import { BoardUnit, CardInstance, DeckId, GameState, PlayerState } from '../src/types/game';
import { isValidDeckId, validateCustomCards } from '../src/utils/gameRules';
import {
  deleteUserDeck,
  getUserByToken,
  listUserDecks,
  loginUser,
  logoutToken,
  registerUser,
  upsertUserDeck,
} from './db';
import {
  advancePhase,
  answerQuiz,
  attackUnit,
  createGameState,
  endTurn,
  playCard,
  resolvePendingAbility,
  timeoutQuiz,
} from './gameEngine';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface Room {
  roomId: string;
  host: { id: string; name: string; deckId: DeckId; customCards?: string[] };
  guest?: { id: string; name: string; deckId: DeckId; customCards?: string[] };
  state?: GameState;
  quizTimer?: ReturnType<typeof setTimeout>;
  quizTimerExpiresAt?: number;
}

export interface CreateServerAppOptions {
  quizTimeoutMs?: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Returns a non-mutating clone of `state` tailored for `playerIndex`:
 * - Masks opponent's `hand` and `deck` cards as `{ instanceId, defId: 'hidden' }`
 *   (stripping `manaDiscount`, `atkBuff`, `hpBuff`).
 * - Masks `quiz.question.correctIndex` as `-1`.
 * - Keeps `me.deck` intact so `1.3` deck search continues to work.
 */
export function sanitizeStateForPlayer(state: GameState, playerIndex: 0 | 1): GameState {
  const oppIndex: 0 | 1 = playerIndex === 0 ? 1 : 0;

  const cloneCard = (c: CardInstance): CardInstance => ({ ...c });
  const hideCard = (c: CardInstance): CardInstance => ({
    instanceId: c.instanceId,
    defId: 'hidden',
  });
  const cloneUnit = (u: BoardUnit | null): BoardUnit | null =>
    u
      ? {
          ...u,
          tempKeywords: [...u.tempKeywords],
          grantedKeywords: [...u.grantedKeywords],
        }
      : null;

  const clonePlayer = (p: PlayerState, idx: 0 | 1): PlayerState => {
    const isOpp = idx === oppIndex;
    return {
      ...p,
      hand: isOpp ? p.hand.map(hideCard) : p.hand.map(cloneCard),
      deck: isOpp ? p.deck.map(hideCard) : p.deck.map(cloneCard),
      graveyard: p.graveyard.map(cloneCard),
      board: p.board.map(cloneUnit),
    };
  };

  const sanitizedQuiz = state.quiz
    ? {
        ...state.quiz,
        question: {
          ...state.quiz.question,
          choices: [...state.quiz.question.choices],
          correctIndex: -1,
        },
        failedPlayerIndices: state.quiz.failedPlayerIndices
          ? [...state.quiz.failedPlayerIndices]
          : undefined,
        pendingFieldCard: state.quiz.pendingFieldCard
          ? {
              playerIndex: state.quiz.pendingFieldCard.playerIndex,
              card: { ...state.quiz.pendingFieldCard.card },
            }
          : undefined,
      }
    : null;

  const sanitizedPending = state.pendingAbility
    ? {
        ...state.pendingAbility,
        remainingUnitIds: [...state.pendingAbility.remainingUnitIds],
      }
    : state.pendingAbility;

  return {
    ...state,
    players: [clonePlayer(state.players[0], 0), clonePlayer(state.players[1], 1)],
    fieldZone: state.fieldZone ? { ...state.fieldZone } : null,
    quiz: sanitizedQuiz,
    pendingAbility: sanitizedPending,
    logs: [...state.logs],
  };
}

function getBearerToken(req: express.Request): string {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = getBearerToken(req);
  const user = getUserByToken(token);
  if (!user) {
    return res.status(401).json({ ok: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
  }
  (req as express.Request & { user: typeof user; token: string }).user = user;
  (req as express.Request & { user: typeof user; token: string }).token = token;
  next();
}

export function createServerApp(options: CreateServerAppOptions = {}) {
  const quizTimeoutMs = options.quizTimeoutMs ?? 15_500;

  const app = express();
  app.use(cors());
  app.use(express.json());

  // Return JSON 400 instead of Express default HTML error page on malformed JSON body
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400 &&
      'body' in err
    ) {
      return res.status(400).json({ ok: false, error: 'Invalid JSON body' });
    }
    return next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/auth/register', (req, res) => {
    const body = isPlainObject(req.body) ? req.body : {};
    const username = typeof body.username === 'string' ? body.username : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const result = registerUser(username, password);
    if (!result.ok) {
      return res.status(400).json(result);
    }
    return res.json(result);
  });

  app.post('/api/auth/login', (req, res) => {
    const body = isPlainObject(req.body) ? req.body : {};
    const username = typeof body.username === 'string' ? body.username : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const result = loginUser(username, password);
    if (!result.ok) {
      return res.status(401).json(result);
    }
    return res.json(result);
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const { user } = req as express.Request & { user: { id: number; username: string } };
    res.json({ ok: true, user });
  });

  app.post('/api/auth/logout', requireAuth, (req, res) => {
    const { token } = req as express.Request & { token: string };
    logoutToken(token);
    res.json({ ok: true });
  });

  app.get('/api/decks', requireAuth, (req, res) => {
    const { user } = req as express.Request & { user: { id: number; username: string } };
    const decks = listUserDecks(user.id);
    res.json({ ok: true, decks });
  });

  app.post('/api/decks', requireAuth, (req, res) => {
    const { user } = req as express.Request & { user: { id: number; username: string } };
    if (!isPlainObject(req.body)) {
      return res.status(400).json({ ok: false, error: 'ข้อมูลเด็คไม่ถูกต้อง' });
    }
    const result = upsertUserDeck(
      user.id,
      req.body as { id?: string; name: unknown; deckId: unknown; cards: Record<string, number> }
    );
    if (!result.ok) {
      return res.status(400).json(result);
    }
    res.json(result);
  });

  app.delete('/api/decks/:id', requireAuth, (req, res) => {
    const { user } = req as express.Request & { user: { id: number; username: string } };
    const deleted = deleteUserDeck(user.id, String(req.params.id));
    if (!deleted) {
      return res.status(404).json({ ok: false, error: 'ไม่พบเด็คที่ต้องการลบ' });
    }
    res.json({ ok: true });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Not found' });
  });

  const distDir = path.resolve(__dirname, '..', 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  const rooms = new Map<string, Room>();

  function generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
      if (!rooms.has(code)) return code;
    }
    let fallback = '';
    do {
      fallback = crypto.randomBytes(3).toString('hex').toUpperCase();
    } while (rooms.has(fallback));
    return fallback;
  }

  function getPlayerIndex(room: Room, socketId: string): 0 | 1 | null {
    if (room.host.id === socketId) return 0;
    if (room.guest?.id === socketId) return 1;
    return null;
  }

  function clearRoomQuizTimer(room: Room) {
    if (room.quizTimer) {
      clearTimeout(room.quizTimer);
      room.quizTimer = undefined;
    }
    room.quizTimerExpiresAt = undefined;
  }

  function syncQuizTimer(room: Room) {
    const state = room.state;
    if (!state || state.phase !== 'quiz' || !state.quiz) {
      clearRoomQuizTimer(room);
      return;
    }
    const expiresAt = state.quiz.expiresAt;
    if (room.quizTimer && room.quizTimerExpiresAt === expiresAt) {
      return;
    }
    clearRoomQuizTimer(room);
    room.quizTimerExpiresAt = expiresAt;
    room.quizTimer = setTimeout(() => {
      room.quizTimer = undefined;
      room.quizTimerExpiresAt = undefined;
      if (!room.state || room.state.phase !== 'quiz') return;
      timeoutQuiz(room.state, true);
      broadcastGameState(room);
    }, quizTimeoutMs);
  }

  function broadcastGameState(room: Room) {
    if (!room.state) return;
    syncQuizTimer(room);
    io.to(room.host.id).emit('game_state', sanitizeStateForPlayer(room.state, 0));
    if (room.guest) {
      io.to(room.guest.id).emit('game_state', sanitizeStateForPlayer(room.state, 1));
    }
  }

  function closeRoomForSocket(code: string, room: Room, socketId: string, reason: string) {
    clearRoomQuizTimer(room);
    const matchEnded = room.state?.phase === 'ended';
    const otherId = room.host.id === socketId ? room.guest?.id : room.host.id;

    if (!matchEnded && otherId) {
      io.to(otherId).emit('opponent_disconnected');
    }

    io.sockets.sockets.get(socketId)?.leave(code);
    if (otherId) {
      io.sockets.sockets.get(otherId)?.leave(code);
    }

    rooms.delete(code);
    console.log(`🚪 Room ${code} closed (${reason})`);
  }

  function leaveExistingRooms(socketId: string, reason: string) {
    for (const [code, room] of Array.from(rooms.entries())) {
      if (room.host.id === socketId || room.guest?.id === socketId) {
        closeRoomForSocket(code, room, socketId, reason);
      }
    }
  }

  io.on('connection', (socket) => {
    console.log(`🔌 Connected: ${socket.id}`);

    socket.on('create_room', (payload: unknown, cb?: unknown) => {
      const reply = typeof cb === 'function' ? (cb as (res: unknown) => void) : () => {};
      if (!isPlainObject(payload)) {
        reply({ ok: false, error: 'ข้อมูลสร้างห้องไม่ถูกต้อง' });
        return;
      }
      const { name, deckId, customCards } = payload;
      if (!isValidDeckId(deckId)) {
        reply({ ok: false, error: 'ประเภทเด็คไม่ถูกต้อง' });
        return;
      }

      leaveExistingRooms(socket.id, 'create_room');

      const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 32) : 'Player 1';
      const roomId = generateRoomCode();
      const room: Room = {
        roomId,
        host: {
          id: socket.id,
          name: cleanName,
          deckId,
          customCards: validateCustomCards(deckId, customCards as string[] | undefined),
        },
      };
      rooms.set(roomId, room);
      socket.join(roomId);
      console.log(`🏠 Room ${roomId} created by ${room.host.name} (${deckId})`);
      reply({ ok: true, roomId, playerIndex: 0 });
    });

    socket.on('join_room', (payload: unknown, cb?: unknown) => {
      const reply = typeof cb === 'function' ? (cb as (res: unknown) => void) : () => {};
      if (!isPlainObject(payload)) {
        reply({ ok: false, error: 'ข้อมูลเข้าร่วมห้องไม่ถูกต้อง' });
        return;
      }
      const { roomId, name, deckId, customCards } = payload;
      if (typeof roomId !== 'string' || !roomId.trim()) {
        reply({ ok: false, error: 'กรุณากรอกรหัสห้อง' });
        return;
      }
      if (!isValidDeckId(deckId)) {
        reply({ ok: false, error: 'ประเภทเด็คไม่ถูกต้อง' });
        return;
      }

      const code = roomId.trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        reply({ ok: false, error: 'ไม่พบห้องนี้' });
        return;
      }
      if (room.host.id === socket.id) {
        reply({ ok: false, error: 'ไม่สามารถเข้าร่วมห้องของตัวเองได้' });
        return;
      }
      if (room.guest) {
        reply({ ok: false, error: 'ห้องเต็มแล้ว' });
        return;
      }

      leaveExistingRooms(socket.id, 'join_room');

      const cleanName = typeof name === 'string' && name.trim() ? name.trim().slice(0, 32) : 'Player 2';
      room.guest = {
        id: socket.id,
        name: cleanName,
        deckId,
        customCards: validateCustomCards(deckId, customCards as string[] | undefined),
      };
      socket.join(code);

      room.state = createGameState(code, room.host, room.guest);
      reply({ ok: true, roomId: code, playerIndex: 1 });
      broadcastGameState(room);
      console.log(`⚔️ Room ${code} started: ${room.host.name} vs ${room.guest.name}`);
    });

    socket.on('play_card', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const { roomId, cardInstanceId, slotIndex, targetInstanceId, targetInstanceIds } = payload;
      if (typeof roomId !== 'string' || typeof cardInstanceId !== 'string') return;
      if (slotIndex !== undefined && (typeof slotIndex !== 'number' || !Number.isInteger(slotIndex))) return;
      if (targetInstanceId !== undefined && typeof targetInstanceId !== 'string') return;
      if (
        targetInstanceIds !== undefined &&
        (!Array.isArray(targetInstanceIds) || !targetInstanceIds.every((id) => typeof id === 'string'))
      ) {
        return;
      }

      const room = rooms.get(roomId);
      if (!room || !room.state) return;
      const pIdx = getPlayerIndex(room, socket.id);
      if (pIdx === null) return;

      const res = playCard(
        room.state,
        pIdx,
        cardInstanceId,
        slotIndex as number | undefined,
        targetInstanceId as string | undefined,
        targetInstanceIds as string[] | undefined
      );
      if (!res.ok) {
        socket.emit('action_error', res.error);
        return;
      }
      broadcastGameState(room);
    });

    socket.on('resolve_pending_ability', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const { roomId, targetInstanceId } = payload;
      if (typeof roomId !== 'string') return;
      if (targetInstanceId !== undefined && typeof targetInstanceId !== 'string') return;

      const room = rooms.get(roomId);
      if (!room || !room.state) return;
      const pIdx = getPlayerIndex(room, socket.id);
      if (pIdx === null) return;

      const res = resolvePendingAbility(room.state, pIdx, targetInstanceId);
      if (!res.ok) {
        socket.emit('action_error', res.error);
        return;
      }
      broadcastGameState(room);
    });

    socket.on('attack', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const { roomId, attackerInstanceId, targetInstanceId } = payload;
      if (typeof roomId !== 'string' || typeof attackerInstanceId !== 'string') return;
      if (targetInstanceId !== undefined && typeof targetInstanceId !== 'string') return;

      const room = rooms.get(roomId);
      if (!room || !room.state) return;
      const pIdx = getPlayerIndex(room, socket.id);
      if (pIdx === null) return;

      const res = attackUnit(room.state, pIdx, attackerInstanceId, targetInstanceId);
      if (!res.ok) {
        socket.emit('action_error', res.error);
        return;
      }
      broadcastGameState(room);
    });

    socket.on('end_turn', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const { roomId } = payload;
      if (typeof roomId !== 'string') return;

      const room = rooms.get(roomId);
      if (!room || !room.state) return;
      const pIdx = getPlayerIndex(room, socket.id);
      if (pIdx === null) return;

      const res = endTurn(room.state, pIdx);
      if (!res.ok) {
        socket.emit('action_error', res.error);
        return;
      }
      broadcastGameState(room);
    });

    socket.on('advance_phase', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const { roomId } = payload;
      if (typeof roomId !== 'string') return;

      const room = rooms.get(roomId);
      if (!room || !room.state) return;
      const pIdx = getPlayerIndex(room, socket.id);
      if (pIdx === null) return;

      const res = advancePhase(room.state, pIdx);
      if (!res.ok) {
        socket.emit('action_error', res.error);
        return;
      }
      broadcastGameState(room);
    });

    socket.on('answer_quiz', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const { roomId, choiceIndex } = payload;
      if (typeof roomId !== 'string') return;

      const room = rooms.get(roomId);
      if (!room || !room.state) return;
      const pIdx = getPlayerIndex(room, socket.id);
      if (pIdx === null) return;

      const res = answerQuiz(room.state, pIdx, choiceIndex as number);
      if (!res.ok) return;

      socket.emit('quiz_result', { correct: res.correct });
      broadcastGameState(room);
    });

    socket.on('quiz_timeout', (payload: unknown) => {
      if (!isPlainObject(payload)) return;
      const { roomId } = payload;
      if (typeof roomId !== 'string') return;

      const room = rooms.get(roomId);
      if (!room || !room.state) return;
      const pIdx = getPlayerIndex(room, socket.id);
      if (pIdx === null) return;
      if (room.state.phase !== 'quiz') return;

      timeoutQuiz(room.state);
      if ((room.state as GameState).phase !== 'quiz') {
        broadcastGameState(room);
      }
    });

    socket.on('leave_room', (payload: unknown, cb?: unknown) => {
      const reply = typeof cb === 'function' ? (cb as (res: unknown) => void) : () => {};
      if (payload !== undefined && !isPlainObject(payload)) {
        reply({ ok: false });
        return;
      }
      const rawRoomId = isPlainObject(payload) && typeof payload.roomId === 'string'
        ? payload.roomId.trim().toUpperCase()
        : undefined;

      if (rawRoomId) {
        const room = rooms.get(rawRoomId);
        if (!room || getPlayerIndex(room, socket.id) === null) {
          reply({ ok: false });
          return;
        }
        closeRoomForSocket(rawRoomId, room, socket.id, 'leave_room');
        reply({ ok: true });
        return;
      }

      leaveExistingRooms(socket.id, 'leave_room');
      reply({ ok: true });
    });

    socket.on('disconnect', () => {
      leaveExistingRooms(socket.id, 'disconnect');
    });
  });

  const close = async () => {
    for (const room of rooms.values()) {
      clearRoomQuizTimer(room);
    }
    rooms.clear();
    await new Promise<void>((resolve) => io.close(() => resolve()));
    if (httpServer.listening) {
      await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    }
  };

  return {
    app,
    httpServer,
    server: httpServer,
    io,
    rooms,
    sanitizeStateForPlayer,
    close,
  };
}

const isMainModule =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url &&
  process.env.NODE_ENV !== 'test';

if (isMainModule) {
  const { httpServer } = createServerApp();
  const PORT = Number(process.env.PORT) || 3001;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🔮 Grimoire Duel Server running on port ${PORT}`);
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const net of nets[name] || []) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`   LAN IP: http://${net.address}:${PORT}`);
        }
      }
    }
  });
}
