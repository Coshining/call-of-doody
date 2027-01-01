import { PARAMETERS, type Game } from './model';

export const handoffDuration = 0.4;

// 首只沿用单关参数。胃口改变实际食量需求，所有画面仍共用百分比刻度。
export function approachSpeed(fed: number): number {
  return PARAMETERS.monsterSpeed * (1 + 0.18 * fed);
}

export function appetite(fed: number): number {
  return 1 + 0.05 * fed;
}

// 让后段怪物更快重新张嘴，避免连续强喷几乎完全抵消逼近。
export function chewTime(fed: number, length: number): number {
  return length * PARAMETERS.chewPerLength / (1 + 0.03 * fed);
}

export function completeTarget(game: Game): void {
  if (game.mode === 'single') {
    game.phase = 'won';
    return;
  }
  game.fed++;
  game.lastFedAt = game.elapsed;
  game.handoffRemaining = handoffDuration;
  game.mouth = 'chew';
  game.mouthRemaining = 0;
  game.sounds.push('swallow');
}

export function advanceHandoff(game: Game, dt: number): void {
  game.handoffRemaining -= dt;
  if (game.handoffRemaining > 1e-9) return;
  game.handoffRemaining = 0;
  game.distance = 1;
  game.fullness = 0;
  game.mouth = 'open';
  // 已接住的长条跟旧目标退场。身体仍持有排出中的那一份，直到排完或被夹断。
  if (game.emissionPortion?.contact === 'hit') game.emissionPortion.contact = 'spent';
  game.portions = game.portions.filter(portion => portion.contact === 'falling');
}
