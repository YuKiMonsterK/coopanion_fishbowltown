import { describeTools, type WorldDefinition } from 'cortico/world.ts';
import { DEFAULTS, type Config } from './config.ts';
import { FishbowlWorld, LOOK, SUBMIT, TURN_EVENT } from './world.ts';

export const FISHBOWL: WorldDefinition<Config> = {
  id: 'fishbowltown',
  label: '魚缸島',
  defaults: () => ({ ...DEFAULTS }),
  create: (ctx) => new FishbowlWorld(ctx.dataDir, undefined, {
    get: (name) => ctx.secret(name),
    store: (name, value) => ctx.storeSecret(name, value),
  }),
  describe: {
    tools: describeTools([SUBMIT, LOOK], {
      [SUBMIT.name]: '提交一個仍有效的魚缸回合答案。',
      [LOOK.name]: '唯讀查詢島上資訊或操作指南。',
    }),
    events: [{ type: TURN_EVENT, description: '魚缸島送來一個等待她回答的回合。', trigger: 'flush' }],
  },
};
