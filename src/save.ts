import type { GameState } from "./types";

const KEY = "novel-gamify:calling-you";

export function hasSave(): boolean {
  return localStorage.getItem(KEY) !== null;
}

export function loadSave(): GameState | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as GameState;
  } catch {
    return null;
  }
}

export function writeSave(state: GameState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function clearSave(): void {
  localStorage.removeItem(KEY);
}

export function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

export function freshState(start: string, objective = ""): GameState {
  return { scene: start, flags: {}, objective, checkpoint: null };
}
