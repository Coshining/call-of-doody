import { both, gold, ink, line, oval, paint, paper, type Pen } from '../ink';
import type { LevelLook, PerformanceState } from '../performance/state';

const abyss = '#291431';
const abyssEdge = '#5b2a63';
const rainbow = ['#ff5b73', '#ffb23d', '#ffe86b', '#77efd0', '#5cc8ff', '#b98cff'];

export function levelBodyWidth(look: LevelLook): number {
  if (look === 'glutton') return 1.13;
  if (look === 'abyss') return 1.08;
  if (look === 'clean-freak') return 0.97;
  return 1;
}

/** Called inside the body clip so level paint stays on the creature. */
export function drawLevelBody(c: Pen, look: LevelLook, thickReward: boolean): void {
  if (look === 'rainbow') {
    c.save();
    c.globalAlpha *= 0.9;
    for (let index = 0; index < rainbow.length; index += 1) {
      c.fillStyle = rainbow[index];
      c.fillRect(-132, 23 + index * 9, 264, 10);
    }
    c.restore();
    both(c, () => {
      oval(c, 58, 73, 5, 3, paper);
      oval(c, 72, 55, 3.5, 2.5, paper);
    });
    return;
  }

  if (look === 'glutton') {
    paint(c, 'M-108 43Q-74 101 0 96Q74 101 108 43V104H-108Z', '#2fae98');
    oval(c, 0, 77, 74 + (thickReward ? 8 : 0), 24 + (thickReward ? 4 : 0), '#bdf7be');
    oval(c, 0, 83, 43, 12, '#e9ffd5');
    if (thickReward) {
      line(c, 'M-96 59Q0 110 96 59', 3.2, gold);
      line(c, 'M-78 68Q0 103 78 68', 2.4, '#ff9a21');
    }
    return;
  }

  if (look === 'clean-freak') {
    c.save();
    c.globalAlpha *= 0.34;
    c.fillStyle = '#effcff';
    c.fillRect(-132, -16, 264, 118);
    c.restore();
    both(c, () => {
      oval(c, 47, 72, 8, 5, '#d8fbff', 2.2);
      oval(c, 67, 62, 5, 4, '#d8fbff', 1.8);
      oval(c, 80, 74, 3.5, 3, '#d8fbff', 1.6);
    });
    return;
  }

  if (look === 'abyss') {
    c.save();
    c.globalAlpha *= 0.92;
    c.fillStyle = abyss;
    c.fillRect(-140, -24, 280, 126);
    c.restore();
    paint(c, 'M-84 36Q0 88 84 36Q0 67-84 36Z', '#7a2548', 3);
    line(c, 'M-110 66Q0 103 110 66', 4, abyssEdge);
    both(c, () => {
      oval(c, 58, 72, 6, 4, '#ff6a5b');
      oval(c, 76, 60, 4, 3, '#ff9a42');
    });
  }
}

function speedLines(c: Pen, time: number): void {
  const drift = Math.sin(time * 9) * 2.2;
  both(c, () => {
    c.globalAlpha *= 0.82;
    line(c, `M108 ${20 + drift}L137 ${15 + drift}`, 2.6, gold);
    line(c, `M98 ${48 - drift}L131 ${43 - drift}`, 2.6, paper);
    line(c, `M112 ${67 + drift}L144 ${64 + drift}`, 2.4, gold);
  });
}

function rainbowFace(c: Pen): void {
  both(c, () => {
    oval(c, 79, 42, 10, 5, '#ff5b73');
    oval(c, 85, 56, 5, 3.5, '#ffb23d');
    oval(c, 70, 58, 3, 3, '#5cc8ff');
    line(c, 'M69 28L80 24', 2.2, paper);
  });
  paint(c, 'M-18 19L-10 14L-2 19L-10 24Z', '#ffe86b', 1.6);
}

function gluttonMouth(c: Pen, thickReward: boolean): void {
  c.save();
  line(c, 'M-76 14Q-55 8-28 8Q0 7 28 8Q55 8 76 14', 5.5, '#451934');
  both(c, () => {
    line(c, 'M38 15Q58 17 74 25Q78 32 68 37Q52 39 38 31', 4, '#451934');
    paint(c, 'M40 15L54 21L45 31Z', paper, 2.2);
    paint(c, 'M57 19L69 23L61 34Z', paper, 2);
  });
  line(c, 'M-70 35Q-38 43 0 43Q38 43 70 35', 4.5, '#451934');
  if (thickReward) {
    line(c, 'M-78 37Q0 58 78 37', 3.2, gold);
    line(c, 'M-48 44Q0 61 48 44', 2.3, '#ff9a21');
  }
  c.restore();
}

function cleanFace(c: Pen, pucker: boolean): void {
  both(c, () => {
    paint(c, 'M60 21Q77 18 92 32Q101 42 88 48Q73 54 58 47Q48 40 60 21Z', paper, 3);
    line(c, 'M68 27L77 35M77 27L69 36', 2.2, '#8bdcf5');
    line(c, 'M90 36Q82 31 76 32', 2.4, '#877762');
  });
  line(c, 'M-24 12Q-10 7 0 12Q10 7 24 12', 4.5, ink);
  line(c, 'M-15 18Q0 23 15 18', 3, '#ff8975');
  if (pucker) paint(c, 'M0 25Q-7 20 0 22Q7 20 0 25Z', '#78d8ff', 1.8);
}

function abyssFace(c: Pen): void {
  both(c, () => {
    paint(c, 'M79 22Q111 13 124 35Q125 54 97 54Q82 52 82 35Z', abyss, 5);
    paint(c, 'M95 29L124 37L98 47Z', paper, 2.2);
    line(c, 'M90 50L110 66', 4, '#f2d9a4');
    line(c, 'M74 18L90 8L98 20', 3.2, '#ff6a5b');
  });
  line(c, 'M-58 54Q-34 46 0 50Q34 46 58 54Q32 69 0 67Q-32 69-58 54Z', 3.5, '#3a173f');
  both(c, () => paint(c, 'M30 54L42 57L34 67Z', paper, 1.8));
}

export function drawLevelMonster(c: Pen, perf: PerformanceState, time: number, pucker: boolean): void {
  const look = perf.levelLook;
  if (look === 'bench' && perf.speedBoost) speedLines(c, time);
  else if (look === 'rainbow') rainbowFace(c);
  else if (look === 'glutton') gluttonMouth(c, perf.thickReward);
  else if (look === 'clean-freak') cleanFace(c, pucker);
  else if (look === 'abyss') abyssFace(c);
}
