import { type Action, type Feedback, type Game, type Mode, PARAMETERS, type Portion } from './model';
import { advanceHandoff, appetite, approachSpeed, chewTime, completeTarget } from './endless';

export type { Action, Feedback, Game, GameParameters, Mode, Mouth, Phase, Portion, Sound } from './model';
export { PARAMETERS } from './model';
export { handoffDuration } from './endless';

// 本次试验固定初始口距为 100 厘米，粗细沿用 215 逻辑像素的标尺，与渲染缩放无关。
function recordSize(game: Game, portion: Portion): void {
  game.longest = Math.max(game.longest, portion.length * 100);
  game.widest = Math.max(game.widest, portion.width * 100 / 215);
}

export function createGame(mode: Mode = 'single'): Game {
  return {
    mode, fed: 0, lastFedAt: null, handoffRemaining: 0,
    phase: 'playing', pressure: 0, held: false, forced: false, mouth: 'open',
    fullness: 0, distance: 1, elapsed: 0, longest: 0, widest: 0, peak: 0, accidents: 0,
    portions: [], sounds: [], feedback: null, effort: 0, relief: 0,
    emissionPressure: 0, emissionPortion: null, emissionRemaining: 0, rumbleRemaining: 0,
    mouthRemaining: 0, feedbackRemaining: 0,
  };
}

export function act(game: Game, action: Action): void {
  if (game.phase !== 'playing' || game.forced) return;
  if (action === 'cancel') {
    game.held = false;
    return;
  }
  if (action === 'hold') {
    game.held = true;
    if (game.emissionPortion) cutEmission(game);
    return;
  }
  if (action === 'release') {
    if (!game.held) return;
    game.held = false;
    if (game.pressure > 0) emit(game, false);
    return;
  }

  game.effort = 1;
  game.sounds.push('push');
  if (!game.held) {
    // 开放点按独立成份，不改写正在释放的长条或累积下一份压力。
    const portion = makePortion(PARAMETERS.pushPressure, false);
    portion.length = portion.targetLength;
    portion.bottom = portion.length;
    game.peak = Math.max(game.peak, PARAMETERS.pushPressure);
    game.portions.push(portion);
    recordSize(game, portion);
    return;
  }
  game.pressure = Math.min(PARAMETERS.maxPressure, game.pressure + PARAMETERS.pushPressure);
  game.peak = Math.max(game.peak, game.pressure);
  if (game.pressure >= PARAMETERS.maxPressure) forceEmit(game);
}

export function step(game: Game, seconds: number): void {
  if (game.phase !== 'playing' || seconds <= 0) return;
  let remaining = seconds;
  while (remaining > 0 && game.phase === 'playing') {
    const dt = Math.min(remaining, 1 / 120);
    advance(game, dt);
    remaining -= dt;
  }
}

function advance(game: Game, dt: number): void {
  game.elapsed += dt;
  game.effort = approachZero(game.effort, dt * PARAMETERS.expressionFall);
  game.relief = approachZero(game.relief, dt * PARAMETERS.expressionFall);
  game.feedbackRemaining -= dt;
  game.rumbleRemaining = Math.max(0, game.rumbleRemaining - dt);
  if (game.feedbackRemaining <= 0) game.feedback = null;
  updatePressure(game, dt);
  if (game.handoffRemaining > 0) {
    updatePortions(game, dt);
    advanceHandoff(game, dt);
    return;
  }
  updateMouth(game, dt);
  // 同步接食会转为咀嚼，但不能撤销本步已到达的碰撞。
  const approach = approachSpeed(game.fed) * dt;
  const reachesPlayer = game.mouth === 'open' && game.distance <= approach;
  updatePortions(game, dt);
  if (reachesPlayer) game.distance = 0;
  else if (game.mouth === 'open') game.distance -= approach;
  if (game.fullness >= 100) {
    game.fullness = 100;
    completeTarget(game);
  } else if (game.distance <= 0) game.phase = 'lost';
}

function updatePressure(game: Game, dt: number): void {
  if (game.forced) {
    game.emissionRemaining -= dt;
    if (game.emissionRemaining <= 0) {
      game.emissionRemaining = 0;
      game.forced = false;
      game.held = false;
      finishEmission(game);
    }
    return;
  }
  if (!game.held) {
    game.pressure = Math.max(0, game.pressure - PARAMETERS.pressureLeak * dt);
    return;
  }
  if (game.pressure < PARAMETERS.clampThreshold) return;
  const excess = game.pressure - PARAMETERS.clampThreshold;
  const rate = Math.min(PARAMETERS.maxAutonomousPressure,
    PARAMETERS.autonomousPressure + excess * PARAMETERS.autonomousRamp / 40);
  const acceleration = game.pressure >= PARAMETERS.maxPressure * 0.8 ? 1.45 : 1;
  game.pressure = Math.min(PARAMETERS.maxPressure, game.pressure + rate * acceleration * dt);
  game.peak = Math.max(game.peak, game.pressure);
  if (game.rumbleRemaining <= 0) {
    game.sounds.push('rumble');
    game.rumbleRemaining = PARAMETERS.rumbleInterval;
  }
  if (game.pressure >= PARAMETERS.maxPressure) forceEmit(game);
}

function updateMouth(game: Game, dt: number): void {
  if (game.mouth === 'open') return;
  game.mouthRemaining -= dt;
  if (game.mouthRemaining > 0) return;
  if (game.mouth === 'chew') {
    game.mouth = 'swallow';
    game.mouthRemaining = PARAMETERS.swallowDuration;
    game.sounds.push('swallow');
  } else game.mouth = 'open';
}

function movePortion(game: Game, portion: Portion, dt: number): Portion['contact'] {
  const previousTop = portion.top;
  portion.travelled += portion.speed * dt;
  portion.top = portion.travelled;
  portion.bottom = portion.top + portion.length;
  // 用步初尾端到步末前端的扫过区间，避免近距离整份越过嘴位。
  const crossesMouth = previousTop <= game.distance && portion.bottom >= game.distance;
  if (!game.handoffRemaining && portion.contact === 'falling' && portion.length > 0 && crossesMouth) {
    portion.contact = game.mouth === 'open' ? 'hit' : 'miss';
    if (portion.contact === 'hit') feed(game, portion.length, portion.width);
    else {
      detachTail(portion, game.elapsed);
      setFeedback(game, 'miss');
    }
  }
  return portion.contact;
}

function updatePortions(game: Game, dt: number): void {
  for (let index = game.portions.length - 1; index >= 0; index -= 1) {
    const portion = game.portions[index];
    if (portion === game.emissionPortion) continue;
    if (portion.contact === 'hit') {
      if (game.mouth === 'open') game.portions.splice(index, 1);
      continue;
    }
    const contact = movePortion(game, portion, dt);
    if (portion.top > 1 && contact !== 'hit') game.portions.splice(index, 1);
  }

  const portion = game.emissionPortion;
  if (!portion || game.emissionRemaining <= 0) return;
  const duration = portion.forced ? PARAMETERS.forceDuration : PARAMETERS.releaseDuration;
  const amount = Math.min(portion.targetLength - portion.length, portion.targetLength * dt / duration);
  portion.length += amount;
  portion.bottom = portion.top + portion.length;
  if (portion.contact === 'hit') {
    if (!game.handoffRemaining) addFullness(game, amount, portion.width);
  } else if (portion.contact !== 'spent') {
    movePortion(game, portion, dt);
    if (portion.top > 1) game.portions = game.portions.filter(item => item !== portion);
  }
  recordSize(game, portion);
  if (portion.length >= portion.targetLength - 1e-9) {
    portion.length = portion.targetLength;
    portion.bottom = portion.top + portion.length;
    finishEmission(game);
  }
}

function finishEmission(game: Game): void {
  game.emissionPressure = 0;
  game.emissionPortion = null;
  game.emissionRemaining = 0;
}

function detachTail(portion: Portion, elapsed: number): void {
  if (portion.tail === 'attached') portion.tail = { detachedAt: elapsed };
}

function emit(game: Game, forced: boolean): void {
  if (game.pressure <= 0 || game.emissionPortion) return;
  // 自然排完后仍可连着嘴咀嚼，直到下一根长条接替出口。
  for (const previous of game.portions) detachTail(previous, game.elapsed);
  const pressure = game.pressure;
  const portion = makePortion(pressure, forced);
  portion.tail = 'attached';
  game.portions.push(portion);
  game.emissionPortion = portion;
  game.emissionPressure = pressure;
  game.emissionRemaining = forced ? PARAMETERS.forceDuration : PARAMETERS.releaseDuration;
  game.pressure = 0;
  game.sounds.push(forced ? 'burst' : 'release');
  if (forced) {
    game.forced = true;
    game.held = false;
    game.accidents += 1;
    setFeedback(game, 'burst');
  } else game.relief = 1;
}

function makePortion(pressure: number, forced: boolean): Portion {
  const ratio = pressure / PARAMETERS.maxPressure;
  const width = PARAMETERS.minWidth + ratio * (PARAMETERS.maxWidth - PARAMETERS.minWidth);
  return {
    top: 0, bottom: 0, width, forced, travelled: 0, length: 0,
    speed: forced ? PARAMETERS.forceSpeed : pressure >= PARAMETERS.clampThreshold ? PARAMETERS.highPressureSpeed : PARAMETERS.portionSpeed,
    contact: 'falling', tail: 'pellet', targetLength: ratio * (forced ? 0.9 : 0.8),
  };
}

function cutEmission(game: Game): void {
  const portion = game.emissionPortion;
  if (!portion) return;
  detachTail(portion, game.elapsed);
  const remaining = Math.max(0, portion.targetLength - portion.length);
  const unspent = portion.targetLength > 0 ? game.emissionPressure * remaining / portion.targetLength : 0;
  game.pressure = Math.min(PARAMETERS.maxPressure, game.pressure + unspent);
  portion.targetLength = portion.length;
  game.emissionPortion = null;
  game.emissionPressure = 0;
  if (!game.forced) game.emissionRemaining = 0;
  setFeedback(game, 'cut');
}

function forceEmit(game: Game): void {
  if (!game.forced) emit(game, true);
}

function feed(game: Game, length: number, width: number): void {
  if (length <= 0) return;
  game.mouth = 'chew';
  game.mouthRemaining = PARAMETERS.chewBase;
  addFullness(game, length, width);
  setFeedback(game, 'hit');
}

function addFullness(game: Game, length: number, width: number): void {
  const gain = length * (PARAMETERS.fullnessPerLength + width * PARAMETERS.fullnessPerWidth);
  game.fullness = Math.min(100, game.fullness + gain / appetite(game.fed));
  game.mouthRemaining += chewTime(game.fed, length);
}

function setFeedback(game: Game, feedback: Exclude<Feedback, null>): void {
  game.feedback = feedback;
  game.feedbackRemaining = PARAMETERS.feedbackDuration;
}

function approachZero(value: number, amount: number): number {
  return Math.max(0, value - amount);
}
