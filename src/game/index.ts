import {
  Action,
  Feedback,
  Game,
  Mouth,
  PARAMETERS,
  Portion,
  Sound,
} from './model';

export type {
  Action,
  Feedback,
  Game,
  GameParameters,
  Mouth,
  Phase,
  Portion,
  Sound,
} from './model';
export { PARAMETERS } from './model';

export function createGame(): Game {
  return {
    phase: 'playing',
    pressure: 0,
    held: false,
    forced: false,
    mouth: 'open',
    fullness: 0,
    distance: 1,
    elapsed: 0,
    longest: 0,
    widest: 0,
    peak: 0,
    accidents: 0,
    portions: [],
    sounds: [],
    feedback: null,
    effort: 0,
    relief: 0,
    emissionRemaining: 0,
    mouthRemaining: 0,
    feedbackRemaining: 0,
  };
}

export function act(game: Game, action: Action): void {
  if (game.phase !== 'playing') return;

  if (action === 'cancel') {
    game.held = false;
    return;
  }

  if (action === 'hold') {
    if (!game.forced) {
      game.held = true;
      if (game.emissionRemaining > 0) {
        game.emissionRemaining = 0;
        game.sounds.push('release');
        setFeedback(game, 'cut');
      }
    }
    return;
  }

  if (action === 'release') {
    if (game.forced || !game.held) return;
    game.held = false;
    if (game.pressure > 0) emit(game, false);
    return;
  }

  game.effort = 1;
  game.sounds.push('push');
  game.pressure = clamp(game.pressure + PARAMETERS.pushPressure, 0, PARAMETERS.maxPressure);
  game.peak = Math.max(game.peak, game.pressure);
  if (game.pressure >= PARAMETERS.maxPressure) {
    forceEmit(game);
  } else if (!game.held && game.emissionRemaining <= 0) {
    emit(game, false);
  }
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
  if (game.feedbackRemaining <= 0) game.feedback = null;

  updatePressure(game, dt);
  updateMouth(game, dt);
  updatePortions(game, dt);
  if (game.phase !== 'playing') return;

  if (game.mouth === 'open') {
    game.distance = Math.max(0, game.distance - PARAMETERS.monsterSpeed * dt);
  }

  // A mouthful landing at the same instant as contact wins before the bite check.
  if (game.fullness >= 100) {
    game.fullness = 100;
    game.phase = 'won';
  } else if (game.distance <= 0) {
    game.phase = 'lost';
  }
}

function updatePressure(game: Game, dt: number): void {
  if (game.forced) {
    game.emissionRemaining -= dt;
    if (game.emissionRemaining <= 0) game.forced = false;
    return;
  }

  if (game.held && game.pressure >= PARAMETERS.clampThreshold) {
    const excess = game.pressure - PARAMETERS.clampThreshold;
    const rate = Math.min(
      PARAMETERS.maxAutonomousPressure,
      PARAMETERS.autonomousPressure + excess * PARAMETERS.autonomousRamp / 40,
    );
    game.pressure = Math.min(PARAMETERS.maxPressure, game.pressure + rate * dt);
    game.peak = Math.max(game.peak, game.pressure);
    if (game.pressure >= PARAMETERS.maxPressure) forceEmit(game);
  } else if (!game.held) {
    game.pressure = Math.max(0, game.pressure - PARAMETERS.pressureLeak * dt);
  }
}

function updateMouth(game: Game, dt: number): void {
  if (game.mouth === 'open') return;
  game.mouthRemaining -= dt;
  if (game.mouthRemaining > 0) return;

  if (game.mouth === 'chew') {
    game.mouth = 'swallow';
    game.mouthRemaining = PARAMETERS.swallowDuration;
    game.sounds.push('swallow');
  } else {
    game.mouth = 'open';
  }
}

function updatePortions(game: Game, dt: number): void {
  for (let index = game.portions.length - 1; index >= 0; index -= 1) {
    const portion = game.portions[index];
    portion.travelled += PARAMETERS.portionSpeed * dt;
    portion.top = portion.travelled;
    portion.bottom = portion.travelled + portion.length;

    if (portion.top <= game.distance && portion.bottom >= game.distance) {
      if (game.mouth === 'open') feed(game, portion);
      else setFeedback(game, 'miss');
      game.portions.splice(index, 1);
    } else if (portion.top > 1) {
      game.portions.splice(index, 1);
    }
  }
}

function emit(game: Game, forced: boolean): void {
  if (game.emissionRemaining > 0 && !forced) {
    game.emissionRemaining = 0;
    game.sounds.push('release');
    setFeedback(game, 'cut');
    return;
  }

  const pressure = game.pressure;
  const length = 0.12 + pressure / PARAMETERS.maxPressure * 0.56;
  const width = PARAMETERS.minWidth + pressure / PARAMETERS.maxPressure *
    (PARAMETERS.maxWidth - PARAMETERS.minWidth);
  const portion: Portion = {
    top: 0,
    bottom: length,
    width,
    forced,
    travelled: 0,
    length,
  };
  game.portions.push(portion);
  game.longest = Math.max(game.longest, length * 100);
  game.widest = Math.max(game.widest, width);
  game.pressure = 0;
  game.emissionRemaining = forced ? PARAMETERS.forceDuration : PARAMETERS.releaseDuration;
  game.sounds.push(forced ? 'burst' : 'release');
  if (forced) {
    game.forced = true;
    game.accidents += 1;
    setFeedback(game, 'burst');
  } else {
    game.relief = 1;
  }
}

function forceEmit(game: Game): void {
  if (game.forced) return;
  emit(game, true);
}

function feed(game: Game, portion: Portion): void {
  const gain = portion.length * PARAMETERS.fullnessPerLength +
    portion.width * PARAMETERS.fullnessPerPressure / 10;
  game.fullness = Math.min(100, game.fullness + gain);
  game.mouth = 'chew';
  game.mouthRemaining = PARAMETERS.chewBase + portion.length * PARAMETERS.chewPerLength;
  game.sounds.push('rumble');
  setFeedback(game, 'hit');
}

function setFeedback(game: Game, feedback: Exclude<Feedback, null>): void {
  game.feedback = feedback;
  game.feedbackRemaining = PARAMETERS.feedbackDuration;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function approachZero(value: number, amount: number): number {
  return Math.max(0, value - amount);
}
