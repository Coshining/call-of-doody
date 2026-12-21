import { expect, test } from '@playwright/test';
import { act, createGame, step, type Game } from '../src/game';

function charge(taps: number): Game {
  const game = createGame();
  act(game, 'hold');
  for (let i = 0; i < taps; i++) act(game, 'push');
  return game;
}

test('零压松手、取消夹紧和迟到的抬手都不会凭空投食', () => {
  for (const taps of [0, 9]) {
    const game = charge(taps);
    if (taps > 0) act(game, 'cancel');
    act(game, 'release');
    act(game, 'release');
    step(game, 3);
    expect(game).toMatchObject({
      held: false, forced: false, emissionRemaining: 0, portions: [],
      longest: 0, widest: 0, fullness: 0, mouth: 'open',
    });
    expect(game.sounds).not.toContain('release');
  }
});
