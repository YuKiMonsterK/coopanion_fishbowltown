import { describeTools, type WorldDefinition } from 'cortico/world.ts';
import { DEFAULTS, type Config } from './config.ts';
import { FishbowlWorld, LOOK, SUBMIT, TURN_EVENT } from './world.ts';

export const FISHBOWL: WorldDefinition<Config> = {
  id: 'fishbowltown',
  label: '鱼缸岛',
  defaults: () => ({ ...DEFAULTS }),
  create: (ctx) => new FishbowlWorld(ctx.dataDir, undefined, {
    get: (name) => ctx.secret(name),
    store: (name, value) => ctx.storeSecret(name, value),
  }),
  describe: {
    tools: describeTools([SUBMIT, LOOK], {
      [SUBMIT.name]: '提交一个仍有效的鱼缸回合答案。',
      [LOOK.name]: '只读查询岛上信息或操作指南。',
    }),
    // Runtime uses `preempt` for time-critical game/build turns and `flush`
    // for the remaining turns, so the self-description leaves trigger open.
    events: [{ type: TURN_EVENT, description: '鱼缸岛送来一个等待她回答的回合。' }],
  },
};
