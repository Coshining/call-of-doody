import { type Game } from '../../game';
import { reducedMotion } from '../impact';

export type PlayerExpression = 'ready' | 'straining' | 'critical' | 'releasing' | 'panicking' | 'won' | 'lost';
export type MonsterMood = 'open' | 'chew' | 'swallow' | 'pucker' | 'stunned' | 'rushing';
export type BodyStage = 0 | 1 | 2 | 3 | 4;

export interface PerformanceState {
  player: PlayerExpression;
  monster: MonsterMood;
  bodyStage: BodyStage;
  reducedMotion: boolean;
  napkin: boolean;
  pencilBroken: boolean;
  rotateVictory: boolean;
}

interface History {
  sawHit: boolean;
  sawCut: boolean;
}

const history = new WeakMap<Game, History>();

function historyFor(game: Game): History {
  const existing = history.get(game);
  if (existing) return existing;
  const next: History = { sawHit: false, sawCut: false };
  history.set(game, next);
  return next;
}

function playerExpression(game: Game): PlayerExpression {
  if (game.phase === 'won') return 'won';
  if (game.phase === 'lost') return 'lost';
  if (game.forced) return 'panicking';
  if (game.relief > 0.18 && !game.held) return 'releasing';
  if (game.pressure >= 90 || (game.held && game.pressure >= 60)) return 'critical';
  if (game.effort > 0.25 || game.pressure > 28 || game.held) return 'straining';
  return 'ready';
}

function monsterMood(game: Game): MonsterMood {
  if (game.mouth === 'pucker') return 'pucker';
  if (game.mouth === 'chew') return 'chew';
  if (game.mouth === 'swallow') return 'swallow';
  if (game.levelId === '05' && game.level.stunRemaining > 0) return 'stunned';
  if (game.levelId === '15' && game.level.rushRemaining > 0) return 'rushing';
  return 'open';
}

function bodyStage(fullness: number): BodyStage {
  if (fullness >= 95) return 4;
  if (fullness >= 75) return 3;
  if (fullness >= 50) return 2;
  if (fullness >= 25) return 1;
  return 0;
}

export function performanceState(game: Game, reduced = reducedMotion()): PerformanceState {
  const state = historyFor(game);
  if (game.feedback === 'hit') state.sawHit = true;
  if (game.feedback === 'cut') state.sawCut = true;

  return {
    player: playerExpression(game),
    monster: monsterMood(game),
    bodyStage: bodyStage(game.fullness),
    reducedMotion: reduced,
    napkin: game.levelId === '01' && state.sawHit && game.phase === 'playing',
    pencilBroken: game.levelId === '03' && state.sawCut && game.phase !== 'lost',
    rotateVictory: game.levelId === '05' && game.phase === 'won' && !reduced,
  };
}
