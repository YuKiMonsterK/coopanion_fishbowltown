import { describeTools, type WorldDefinition } from 'cortico/world.ts';
import { DEFAULTS, type Config } from './config.ts';
import { FishbowlWorld, LOOK, RECORDS, SUBMIT, TURN_EVENT } from './world.ts';

export const FISHBOWL: WorldDefinition<Config> = {
  id: 'fishbowltown',
  label: '鱼缸岛（第三方接入）',
  defaults: () => ({ ...DEFAULTS }),
  create: (ctx) => new FishbowlWorld(ctx.dataDir, undefined, {
    get: (name) => ctx.secret(name),
    store: (name, value) => ctx.storeSecret(name, value),
  }),
  describe: {
    tools: describeTools([SUBMIT, LOOK, RECORDS], {
      [SUBMIT.name]: '提交一个仍有效的鱼缸回合答案。',
      [LOOK.name]: '只读查询岛上信息或操作指南。',
      [RECORDS.name]: '只读查询鲸遇、最近回执、店账、花费、串门、战绩、小镇回报、相册、一周记录、房间礼物或岛上近况。',
    }),
    // Runtime uses `preempt` for game/build turns and agency turns marked door, and `flush`
    // for the remaining turns, so the self-description leaves trigger open.
    events: [{ type: TURN_EVENT, description: '鱼缸岛送来一个等待她回答的回合。' }],
  },
};
