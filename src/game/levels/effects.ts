import { PARAMETERS, type Game, type LevelRuntime } from '../model';
import { recordSize } from '../statistics';
import { getLevel, isRushRound, type LevelDefinition, type LevelEffectKey } from './definitions';

export function emptyLevelRuntime(): LevelRuntime {
  return { stunRemaining: 0, puckerRemaining: 0, rushRemaining: 0, round: 0, continuation: null };
}

export function levelDefinition(game: Game): LevelDefinition | undefined {
  return game.levelId ? getLevel(game.levelId) : undefined;
}

export function hasEffect(game: Game, key: LevelEffectKey): boolean {
  return levelDefinition(game)?.effects.includes(key) ?? false;
}

/** 05 晕眩与 09 抿嘴时为零；15 急爬阶段叠加倍率。 */
export function approachSpeedMultiplier(game: Game): number {
  const def = levelDefinition(game);
  if (!def) return 1;
  if (game.level.stunRemaining > 0) return 0;
  let multiplier = def.approachSpeedMultiplier;
  if (hasEffect(game, 'boss-rounds') && game.level.rushRemaining > 0) {
    multiplier *= def.rushSpeedMultiplier ?? 1;
  }
  return multiplier;
}

export function portionSpeedMultiplier(game: Game): number {
  return levelDefinition(game)?.portionSpeedMultiplier ?? 1;
}

export function fullnessGainMultiplier(game: Game, width: number): number {
  const def = levelDefinition(game);
  if (!def || !hasEffect(game, 'prefer-thick')) return 1;
  return width >= (def.thickThreshold ?? Infinity) ? def.thickGainMultiplier ?? 1 : 1;
}

export function chewMultiplier(game: Game): number {
  const def = levelDefinition(game);
  if (!def || !hasEffect(game, 'boss-rounds')) return 1;
  return isRushRound(game.level.round) ? 1 : def.slowChewMultiplier ?? 1;
}

export function nextRoundIsRush(game: Game): boolean {
  return hasEffect(game, 'boss-rounds') && isRushRound(game.level.round + 1);
}

export function advanceLevel(game: Game, dt: number): void {
  const def = levelDefinition(game);
  if (!def) return;
  if (hasEffect(game, 'stun')) {
    game.level.stunRemaining = Math.max(0, game.level.stunRemaining - dt);
  }
  if (hasEffect(game, 'pucker') && game.level.puckerRemaining > 0) {
    game.level.puckerRemaining -= dt;
    if (game.level.puckerRemaining <= 0) {
      game.level.puckerRemaining = 0;
      game.mouth = 'open';
    }
  }
  if (hasEffect(game, 'boss-rounds') && game.mouth === 'open' && game.level.rushRemaining > 0) {
    game.level.rushRemaining = Math.max(0, game.level.rushRemaining - dt);
  }
  if (hasEffect(game, 'continuation')) advanceContinuation(game, def, dt);
}

/** 有效接食后重置急爬，并让 15 的慢嚼按当前轮次生效。 */
export function afterFeed(game: Game): void {
  if (hasEffect(game, 'boss-rounds')) game.level.rushRemaining = 0;
}

/** 吞完才触发 05 晕眩、09 抿嘴与 15 换轮；漏接不会经过这里。 */
export function afterSwallow(game: Game): void {
  const def = levelDefinition(game);
  if (!def) return;
  if (hasEffect(game, 'stun')) {
    game.mouth = 'open';
    game.level.stunRemaining = def.stunDuration ?? 0;
  } else if (hasEffect(game, 'pucker')) {
    game.mouth = 'pucker';
    game.level.puckerRemaining = def.puckerDuration ?? 0;
  }
  if (hasEffect(game, 'boss-rounds')) {
    game.level.round += 1;
    game.level.rushRemaining = isRushRound(game.level.round) ? def.rushDuration ?? 0 : 0;
  }
}

/** 10：正常长条自然结束或主动夹断后安排唯一一段延迟续段。 */
export function scheduleContinuation(game: Game): void {
  const def = levelDefinition(game);
  if (!def || !hasEffect(game, 'continuation')) return;
  if (game.level.continuation) return;
  game.level.continuation = {
    remaining: def.continuationDelay ?? 0,
    width: def.continuationWidth ?? 18,
    length: def.continuationLength ?? 0.35,
  };
}

function advanceContinuation(game: Game, def: LevelDefinition, dt: number): void {
  const pending = game.level.continuation;
  if (!pending) return;
  pending.remaining -= dt;
  if (pending.remaining > 0) return;
  game.level.continuation = null;
  const portion = {
    top: 0,
    bottom: pending.length,
    width: pending.width,
    forced: false,
    travelled: 0,
    length: pending.length,
    targetLength: pending.length,
    speed: PARAMETERS.portionSpeed * def.portionSpeedMultiplier,
    contact: 'falling' as const,
    tail: 'pellet' as const,
  };
  game.portions.push(portion);
  recordSize(game, portion);
}
