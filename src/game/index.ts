import { type Action, type Feedback, type Game, type Mouth, PARAMETERS, type Portion, type Sound } from './model';

export type { Action, Feedback, Game, GameParameters, Mouth, Phase, Portion, Sound } from './model';
export { PARAMETERS } from './model';

export function createGame(): Game {
  return {
    phase: 'playing', pressure: 0, held: false, forced: false, mouth: 'open',
    fullness: 0, distance: 1, elapsed: 0, longest: 0, widest: 0, peak: 0, accidents: 0,
    portions: [], sounds: [], feedback: null, effort: 0, relief: 0,
    emissionPressure: 0, emissionPortion: null, emissionRemaining: 0, rumbleRemaining: 0,
    mouthRemaining: 0, feedbackRemaining: 0,
  };
}

export function act(game: Game, action: Action): void {
  if (game.phase !== 'playing') return;
  if (action === 'cancel') {
    if (game.forced) return;
    if (game.held && game.emissionPortion) cutEmission(game);
    game.held = false;
    return;
  }
  if (action === 'hold') {
    if (game.forced) return;
    game.held = true;
    if (game.emissionPortion) cutEmission(game);
    return;
  }
  if (action === 'release') {
    if (game.forced || !game.held) return;
    game.held = false;
    if (game.emissionPortion) cutEmission(game);
    if (game.pressure > 0) emit(game, false);
    return;
  }

  if (!game.held && !game.emissionPortion) {
    game.effort = 1;
    game.sounds.push('push');
    const width = PARAMETERS.minWidth + PARAMETERS.pushPressure / PARAMETERS.maxPressure * (PARAMETERS.maxWidth - PARAMETERS.minWidth);
    const portion = makePortion(PARAMETERS.pushPressure, width, false);
    portion.targetLength = 0.12;
    portion.length = portion.targetLength;
    game.portions.push(portion);
    game.longest = Math.max(game.longest, portion.length * 100 / 215);
    game.widest = Math.max(game.widest, width * 100 / 342);
    return;
  }

  if (!game.held && game.emissionPortion) {
    game.effort = 1;
    game.sounds.push('push');
    const width = PARAMETERS.minWidth + game.pressure / PARAMETERS.maxPressure * (PARAMETERS.maxWidth - PARAMETERS.minWidth);
    const portion = makePortion(game.pressure, width, false);
    portion.targetLength = game.pressure / PARAMETERS.maxPressure * 0.12;
    portion.length = portion.targetLength;
    game.portions.push(portion);
    game.longest = Math.max(game.longest, portion.length * 100 / 215);
    game.widest = Math.max(game.widest, width * 100 / 342);
    game.pressure = 0;
    return;
  }
  game.effort = 1;
  game.sounds.push('push');
  game.pressure = Math.min(PARAMETERS.maxPressure, game.pressure + PARAMETERS.pushPressure);
  game.peak = Math.max(game.peak, game.pressure);
  if (game.pressure >= PARAMETERS.maxPressure) forceEmit(game);
  else if (!game.held && !game.emissionPortion) emit(game, false);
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
  updateMouth(game, dt);
  updatePortions(game, dt);
  if (game.mouth === 'open') {
    const speed = game.distance <= 0.01 ? PARAMETERS.monsterSpeed * 1.8 : PARAMETERS.monsterSpeed;
    game.distance = Math.max(0, game.distance - speed * dt);
  }
  if (game.fullness >= 100) {
    game.fullness = 100;
    game.phase = 'won';
  } else if (game.distance <= 0) game.phase = 'lost';
}

function updatePressure(game: Game, dt: number): void {
  if (game.forced) {
    game.emissionRemaining -= dt;
    if (game.emissionRemaining <= 0) {
      game.emissionRemaining = 0;
      game.forced = false;
      game.held = false;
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

function updatePortions(game: Game, dt: number): void {
  for (let index = game.portions.length - 1; index >= 0; index -= 1) {
    const portion = game.portions[index];
    if (portion === game.emissionPortion) continue;
    if (portion.contact === 'hit') {
      if (game.mouth === 'open') game.portions.splice(index, 1);
      continue;
    }
    if (portion.contact === 'falling' || portion.contact === 'miss') {
      portion.travelled += portion.speed * dt;
      portion.top = portion.travelled;
      portion.bottom = portion.travelled + portion.length;
      if (portion.contact === 'falling' && portion.top <= game.distance && portion.bottom >= game.distance) {
        portion.contact = game.mouth === 'open' ? 'hit' : 'miss';
        if (portion.contact === 'hit') {
          feed(game, portion.length, portion.width);
        } else setFeedback(game, 'miss');
      }
      if ((portion.contact === 'falling' || portion.contact === 'miss') && portion.top > 1) game.portions.splice(index, 1);
    }
  }

  const portion = game.emissionPortion;
  if (!portion || game.emissionRemaining <= 0) return;
  const duration = portion.forced ? PARAMETERS.forceDuration : PARAMETERS.releaseDuration;
  const amount = Math.min(portion.targetLength - portion.length, portion.targetLength * dt / duration);
  portion.length += amount;
  portion.bottom = portion.top + portion.length;
  if (portion.contact === 'hit') addFullness(game, amount, 0);
  else {
    portion.travelled += portion.speed * dt;
    portion.top = portion.travelled;
    portion.bottom = portion.top + portion.length;
    if (portion.contact === 'falling' && portion.top <= game.distance && portion.bottom >= game.distance) {
      portion.contact = game.mouth === 'open' ? 'hit' : 'miss';
      if (portion.contact === 'hit') feed(game, portion.length, portion.width);
      else setFeedback(game, 'miss');
    }
    if (portion.top > 1 && portion.contact !== 'hit') game.portions.splice(game.portions.indexOf(portion), 1);
  }
  game.longest = Math.max(game.longest, portion.length * 100 / 215);
  game.widest = Math.max(game.widest, portion.width * 100 / 342);
  if (portion.length >= portion.targetLength) {
    game.emissionPressure = 0;
    game.emissionPortion = null;
    game.emissionRemaining = 0;
  }
}

function emit(game: Game, forced: boolean): void {
  if (game.pressure <= 0 || game.emissionPortion) return;
  const pressure = game.pressure;
  const width = PARAMETERS.minWidth + pressure / PARAMETERS.maxPressure * (PARAMETERS.maxWidth - PARAMETERS.minWidth);
  const portion = makePortion(pressure, width, forced);
  portion.targetLength = pressure / PARAMETERS.maxPressure * (forced ? 0.9 : 0.8);
  game.portions.push(portion);
  game.emissionPortion = portion;
  game.emissionPressure = pressure;
  game.emissionRemaining = forced ? PARAMETERS.forceDuration : 0.7;
  game.pressure = 0;
  game.sounds.push(forced ? 'burst' : 'release');
  if (forced) {
    game.forced = true;
    game.held = false;
    game.accidents += 1;
    setFeedback(game, 'burst');
  } else game.relief = 1;
}

function makePortion(pressure: number, width: number, forced: boolean): Portion {
  return {
    top: 0, bottom: 0, width, forced, travelled: 0, length: 0,
    speed: forced ? PARAMETERS.forceSpeed : pressure >= PARAMETERS.clampThreshold ? PARAMETERS.highPressureSpeed : PARAMETERS.portionSpeed,
    contact: 'falling', targetLength: 0,
  };
}

function cutEmission(game: Game): void {
  const portion = game.emissionPortion;
  if (!portion) return;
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
  addFullness(game, length, width);
  if (game.mouth === 'open') {
    game.mouth = 'chew';
    game.mouthRemaining = PARAMETERS.chewBase + length * PARAMETERS.chewPerLength;
  }
  game.sounds.push('rumble');
  setFeedback(game, 'hit');
}

function addFullness(game: Game, length: number, width: number): void {
  game.fullness = Math.min(100, game.fullness + length * PARAMETERS.fullnessPerLength + width * PARAMETERS.fullnessPerWidth / 100);
}

function setFeedback(game: Game, feedback: Exclude<Feedback, null>): void {
  game.feedback = feedback;
  game.feedbackRemaining = PARAMETERS.feedbackDuration;
}

function approachZero(value: number, amount: number): number {
  return Math.max(0, value - amount);
}
