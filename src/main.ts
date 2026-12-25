import './style.css';
import { GameController } from './game/GameController';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) throw new Error('Missing #game-canvas');

const game = new GameController(canvas);
void game.init();
