import { getLevel, nextRoundIsRush, type Game } from '../../game';
import { reducedMotion } from '../impact';

export type PlayerExpression = 'ready' | 'straining' | 'critical' | 'releasing' | 'panicking' | 'won' | 'lost';
export type MonsterMood = 'open' | 'chew' | 'swallow' | 'pucker' | 'stunned' | 'rushing';
export type BodyStage = 0 | 1 | 2 | 3 | 4;
export type BossPattern = 'calm' | 'rush' | 'none';
export type LevelLook = 'plain' | 'bench' | 'trench' | 'rainbow' | 'glutton' | 'clean-freak' | 'mushroom' | 'abyss';

export interface PerformanceState {
  player: PlayerExpression;
  monster: MonsterMood;
  bodyStage: BodyStage;
  reducedMotion: boolean;
  napkin: boolean;
  pencilBroken: boolean;
  rotateVictory: boolean;
  speedBoost: boolean;
  thickReward: boolean;
  stunMarkers: boolean;
  tears: boolean;
  continuationPending: boolean;
  bossPattern: BossPattern;
  levelLook: LevelLook;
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

export function isThickPortion(game: Game, width: number): boolean {
  if (game.levelId !== '06') return false;
  const threshold = getLevel('06')?.thickThreshold;
  return threshold !== undefined && width >= threshold;
}

function bossPattern(game: Game): BossPattern {
  if (game.levelId !== '15' || game.phase !== 'playing') return 'none';
  const previewingNextRound = game.mouth === 'chew' || game.mouth === 'swallow';
  if (previewingNextRound) return nextRoundIsRush(game) ? 'rush' : 'calm';
  return game.level.rushRemaining > 0 ? 'rush' : 'calm';
}

export function levelLook(game: Game): LevelLook {
  switch (game.levelId) {
    case '02':
      return 'bench';
    case '03':
      return 'trench';
    case '05':
      return 'rainbow';
    case '06':
      return 'glutton';
    case '09':
      return 'clean-freak';
    case '10':
      return 'mushroom';
    case '15':
      return 'abyss';
    default:
      return 'plain';
  }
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
  const mood = monsterMood(game);

  return {
    player: playerExpression(game),
    monster: mood,
    bodyStage: bodyStage(game.fullness),
    reducedMotion: reduced,
    napkin: game.levelId === '01' && state.sawHit && game.phase === 'playing',
    pencilBroken: game.levelId === '03' && state.sawCut && game.phase !== 'lost',
    rotateVictory: game.levelId === '05' && game.phase === 'won' && !reduced,
    speedBoost: game.levelId === '02' && game.phase === 'playing',
    thickReward: game.levelId === '06' && game.portions.some(portion => isThickPortion(game, portion.width)),
    stunMarkers: game.levelId === '05' && game.phase === 'playing' && game.level.stunRemaining > 0,
    tears: game.levelId === '09' && game.phase === 'playing' && game.mouth === 'pucker',
    continuationPending: game.levelId === '10' && game.phase === 'playing' && game.level.continuation !== null,
    bossPattern: bossPattern(game),
    levelLook: levelLook(game),
  };
}
