# 🔮 Grimoire Duel — Math Duel Card Game

1v1 Dark Fantasy turn-based card game with real-time LAN multiplayer, a 3D React Three Fiber tabletop arena, custom deck building backed by SQLite, and fast-paced math duel interruptions.

---

## Tech Stack

- **Frontend (`src/`):** React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Three.js (`@react-three/fiber`, `@react-three/drei`), Howler.js, Lucide React, Socket.io Client
- **Backend (`server/`):** Node.js (`tsx`), Express 5, Socket.io on port `3001`, built-in `node:sqlite` (`DatabaseSync`, WAL mode)
- **Lint & Test:** `oxlint`, `tsc`, Node native test runner via `tsx --test tests`

---

## Project Structure

```text
card/
├── public/
│   ├── Model/               # 3D GLB models (table_arena.glb, stylized_red_potion.glb)
│   ├── UI/                  # Card frames, curved mana gauge SVGs, menu backgrounds
│   ├── cards/deck1|2|3/     # Card artwork (34 cards across 3 archetypes)
│   └── sounds/              # .wav sound effects for Howler.js
├── server/
│   ├── abilities.ts         # Unit on-play, spell, and battle-start ability handlers
│   ├── db.ts                # node:sqlite schema, auth sessions (30-day TTL), custom decks
│   ├── gameEngine.ts        # Authoritative match state, combat, quiz, turn/phase engine
│   └── index.ts             # Express REST API, dist/ static server, Socket.io room server
├── src/
│   ├── components/          # 3D board/cards, curved ManaGauge, modals, Auth & Deck Builder
│   ├── data/
│   │   ├── cards.ts         # 34 card definitions & 3 preset 30-card decks
│   │   └── mathQuestions.ts # 28 4-choice math questions
│   ├── types/game.ts        # Shared game, card, quiz, and turn-phase types
│   ├── utils/
│   │   ├── api.ts           # Auth & Deck REST client
│   │   ├── cardGeometry3D.ts# 3D rounded card meshes & board coordinate constants
│   │   ├── cardTexture.ts   # Dynamic CanvasTexture rendering (stats, status badges, avatars)
│   │   ├── deckStorage.ts   # Preset deck definitions & deck helpers
│   │   ├── gameRules.ts     # Isomorphic rules/validation shared by client & server
│   │   └── sound.ts         # Howler.js SFX manager with Web Audio fallback
│   └── App.tsx              # Auth gate, lobby/waiting room, 3D arena HUD, drag & targeting
└── tests/                   # Automated unit, engine, API/socket, and asset tests
```

---

## Getting Started

Run all commands inside `card/`:

```bash
npm install
```

### Development Mode (2 Terminals)

1. Start the backend server (port `3001`):
   ```bash
   npm run server
   ```
2. Start the Vite frontend dev server (proxies `/api` and `/socket.io` to `http://localhost:3001`):
   ```bash
   npm run dev
   ```

### Production / Single-Server LAN Mode

Build the frontend bundle and serve both the static client and Socket.io/API server from port `3001`:

```bash
npm run build
npm run server
```

When `card/dist/` exists, `server/index.ts` serves the built app and SPA fallback automatically on `0.0.0.0:3001` and prints your LAN IPv4 address(es) (e.g., `http://192.168.x.x:3001`) in the terminal. Other players on the same Wi-Fi/LAN can open that URL in their browser, sign in, and join via the 4-character Room Code.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with `/api` and `/socket.io` proxy to port `3001` |
| `npm run server` | Start Express + Socket.io server on `0.0.0.0:3001` (`tsx server/index.ts`) |
| `npm run build` | Typecheck (`tsc`) and build production bundle to `dist/` (`vite build`) |
| `npm run lint` | Run `oxlint` across the codebase |
| `npm test` | Run automated test suites via `tsx --test tests` |

### Automated Test Suites (`tests/`)

- `tests/gameRules.test.ts` — Shared stat/mana calculation (`H.A.R.M`, `Library of Luna`, `การ์ด 1.2`, `การ์ด 2.10`, `3.1` temp buffs), `canUnitDirectAttack` (`Rest` / `ฉับพลัน`), deck rules, and spell target validation.
- `tests/gameEngine.test.ts` — Authoritative turn phases, `การ์ด 3.3` Main Phase 2 extra combat, `2.6` sacrifice counting, `1.3` & `3.2` pending abilities, piercing math, lethal effects under `H.A.R.M`, quiz resolution/timeout, and 0-ATK attack guards.
- `tests/dbAndServer.test.ts` — SQLite auth/sessions/deck CRUD, `CARD_DB_PATH` isolation, `GET /api/health`, malformed JSON/socket guards, wire state sanitization (`sanitizeStateForPlayer`), `leave_room`, and server-authoritative quiz timers.
- `tests/assetsAndCards.test.ts` — Verifies all 34 cards have existing assets in `public/`, valid 30-card preset decks (`deck1`/`deck2`/`deck3`), and 28 valid 4-choice math questions.

---

## Database & API Notes

- **SQLite (`server/db.ts`):** Uses Node.js built-in `node:sqlite` (`DatabaseSync`) with `WAL` mode and foreign keys enabled. Defaults to `server/db.sqlite`, or set `CARD_DB_PATH` to use an isolated database file.
- **Sessions:** Bearer tokens expire after **30 days** and expired sessions are pruned automatically.
- **Deck Rules:** 30 cards total, max 3 copies per card ID, strictly single-archetype (`deck1` Control, `deck2` Aggro, `deck3` Midrange).
- **REST Endpoints:**
  - `GET /api/health`
  - `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`
  - `GET /api/decks`, `POST /api/decks`, `DELETE /api/decks/:id`
- **Socket.io Events:**
  - Client → Server: `create_room`, `join_room`, `play_card`, `resolve_pending_ability`, `attack`, `advance_phase`, `end_turn`, `answer_quiz`, `quiz_timeout`, `leave_room`
  - Server → Client: `game_state` (sanitized per player), `action_error`, `quiz_result`, `opponent_disconnected`
