export type LevelEffectKey =
  | 'stun'
  | 'prefer-thick'
  | 'pucker'
  | 'continuation'
  | 'boss-rounds';

export interface LevelDefinition {
  id: string;
  name: string;
  description: string;
  approachSpeedMultiplier: number;
  portionSpeedMultiplier: number;
  initialDistance: number;
  effects: LevelEffectKey[];
  stunDuration?: number;
  puckerDuration?: number;
  thickThreshold?: number;
  thickGainMultiplier?: number;
  continuationDelay?: number;
  continuationWidth?: number;
  continuationLength?: number;
  rushDuration?: number;
  rushSpeedMultiplier?: number;
  slowChewMultiplier?: number;
}

function baseline(
  id: string,
  name: string,
  description: string,
  overrides: Partial<LevelDefinition> = {},
): LevelDefinition {
  return {
    id,
    name,
    description,
    approachSpeedMultiplier: 1,
    portionSpeedMultiplier: 1,
    initialDistance: 1,
    effects: [],
    ...overrides,
  };
}

export const LEVEL_ORDER = ['01', '02', '03', '05', '06', '09', '10', '15'] as const;

export const LEVELS: Readonly<Record<string, LevelDefinition>> = {
  '01': baseline('01', '第一口军粮', '普通关基线：留足起手距离，小份和蓄压大份都能接。'),
  '02': baseline('02', '板凳弹射', '排出提速、怪物爬得更快；只提高排出速度，不加肠压。', {
    approachSpeedMultiplier: 1.35,
    portionSpeedMultiplier: 1.5,
  }),
  '03': baseline('03', '半截留着', '初距更近，下落路程仍短；先让它停步，再练长条夹断。', {
    initialDistance: 0.62,
  }),
  '05': baseline('05', '彩虹休假', '有效进食且吞后未饱时，怪物张嘴原地晕眩，期间暂缓逼近。', {
    stunDuration: 1.2,
    effects: ['stun'],
  }),
  '06': baseline('06', '大口优先', '粗大份有额外饱腹收益，小份仍然有效。', {
    thickThreshold: 28,
    thickGainMultiplier: 1.6,
    effects: ['prefer-thick'],
  }),
  '09': baseline('09', '你先别过来', '吞后抿嘴停步，随后必定重新张嘴恢复逼近；抿嘴期间不能接新份。', {
    puckerDuration: 0.9,
    effects: ['pucker'],
  }),
  '10': baseline('10', '明天见', '正常长条结束或主动夹断后，延迟落下一段续段，到嘴时单独结算。', {
    continuationDelay: 0.5,
    continuationWidth: 18,
    continuationLength: 0.35,
    effects: ['continuation'],
  }),
  '15': baseline('15', '深渊加餐', '单嘴交替轮次：首轮常速逼近、接住慢嚼；下一轮重张先急爬再恢复常速。', {
    rushDuration: 0.8,
    rushSpeedMultiplier: 2.4,
    slowChewMultiplier: 1.8,
    effects: ['boss-rounds'],
  }),
};

export function getLevel(id: string): LevelDefinition | undefined {
  return LEVELS[id];
}

export function isRushRound(round: number): boolean {
  return round % 2 === 1;
}
