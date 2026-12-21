import './style.css';
import { GameEngine } from './game/GameEngine';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const engine = new GameEngine(canvas);

// Expose for debugging or future multiplayer transport hook
(window as unknown as { __THAI_HORROR_GAME__?: GameEngine }).__THAI_HORROR_GAME__ = engine;

void engine.boot();
