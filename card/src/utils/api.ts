import { CustomDeck } from '../types/game';

const TOKEN_STORAGE_KEY = 'math_card_auth_token_v1';

export interface AuthUser {
  id: number;
  username: string;
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
  }
  return data as T;
}

export async function apiRegister(username: string, password: string): Promise<{ user: AuthUser; token: string }> {
  const data = await apiFetch<{ ok: true; user: AuthUser; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setStoredToken(data.token);
  return { user: data.user, token: data.token };
}

export async function apiLogin(username: string, password: string): Promise<{ user: AuthUser; token: string }> {
  const data = await apiFetch<{ ok: true; user: AuthUser; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setStoredToken(data.token);
  return { user: data.user, token: data.token };
}

export async function apiFetchMe(): Promise<AuthUser | null> {
  if (!getStoredToken()) return null;
  try {
    const data = await apiFetch<{ ok: true; user: AuthUser }>('/api/auth/me');
    return data.user;
  } catch {
    setStoredToken(null);
    return null;
  }
}

export async function apiLogout(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network errors on logout
  } finally {
    setStoredToken(null);
  }
}

export async function apiListDecks(): Promise<CustomDeck[]> {
  const data = await apiFetch<{ ok: true; decks: CustomDeck[] }>('/api/decks');
  return data.decks;
}

export async function apiSaveDeck(deck: CustomDeck): Promise<CustomDeck> {
  const data = await apiFetch<{ ok: true; deck: CustomDeck }>('/api/decks', {
    method: 'POST',
    body: JSON.stringify({
      id: deck.isPreset ? undefined : deck.id,
      name: deck.name,
      deckId: deck.deckId,
      cards: deck.cards,
    }),
  });
  return data.deck;
}

export async function apiDeleteDeck(id: string): Promise<void> {
  await apiFetch(`/api/decks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
