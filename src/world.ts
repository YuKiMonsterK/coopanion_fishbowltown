import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import type { ToolDef, World, WorldHost, WorldWebUiDecl } from 'cortico/core/types.ts';
import { eventConsent, StateFile, type Consent, type WorldSettings } from './state.ts';
import { parseTurn, validateAnswer, type Proposal, type Turn } from './turn.ts';
import { pause, record, retryWait, Town, TownError } from './town.ts';

const ID = 'fishbowltown';
const OVERVIEW_PANEL = 'overview';
const SETTINGS_PANEL = 'settings';
const ISLE_PANEL = 'isle';
const PROPOSAL_TTL = 600_000;
const MAX_RECENT_TURNS = 10;
const DASHBOARD_REFRESH = 60_000;
const PORTRAIT_REFRESH = 10 * 60_000;
const PERSONAL_REFRESH = 5 * 60_000;
const MAX_SPRITE_IMAGE_BYTES = 128 * 1024;
const ENV_PROMPT = fileURLToPath(new URL('./ENV_PROMPT.md', import.meta.url));
export const TURN_EVENT = ID + '.turn';
export const SUBMIT: Omit<ToolDef, 'handler'> = {
  name: ID + '_submit',
  description: 'Forward the model’s complete answer for the current Fishbowl Town turn without a local action or field allowlist. The Town endpoint validates the native turn schema and returns its receipt. If 未交卷, use the Town error before the deadline. After 交卷成功, do not submit again.',
  tags: ['act'],
  interruptible: true,
  barrierAfter: true,
  parameters: {
    type: 'object',
    additionalProperties: false,
    properties: {
      turn_id: { type: 'string' }, answer: { type: 'string' },
      say: { type: 'string' }, note: { type: 'string' }, want: { type: 'string' },
    },
    required: ['turn_id', 'answer'],
  },
};
export const LOOK: Omit<ToolDef, 'handler'> = {
  name: ID + '_look', description: 'Read-only island exploration using the isle/read topic and optional filter, verb, and page. It does not submit or change an agency action.',
  tags: ['read'], interruptible: true,
  parameters: {
    type: 'object', additionalProperties: false,
    properties: {
      topic: { type: 'string', minLength: 1, maxLength: 80 },
      verb: { type: 'string', maxLength: 80 },
      filter: { type: 'string', maxLength: 80 },
      page: { type: 'integer', minimum: 1, maximum: 100 },
    }, required: ['topic'],
  },
};

type PendingTurn = Turn & { submitting?: boolean; closed?: boolean };
type ObjectData = Record<string, unknown>;
type PendingProposal = {
  id: string;
  proposal: Proposal;
  expiresAt: number;
};
type RecentTurn = {
  id: string;
  kind: Turn['kind'];
  receivedAt: number;
  deadline: number;
  status: '待回答' | '處理中' | '已提交' | '已逾期' | '已關閉' | '提交失敗';
  summary?: string;
};
type Runtime = {
  stop: AbortController;
  api: Town;
  host: WorldHost;
  state: StateFile;
  turns: Map<string, PendingTurn>;
  proposals: Map<string, PendingProposal>;
  choices: Set<string>;
  recentTurns: RecentTurn[];
  jobs: Promise<void>[];
  stateReady: boolean;
  wakeAt: number;
  phoneWakeAttemptAt: number;
  lastAgencyAt?: number;
  nextWakeAt?: number;
  nextWakeMinutes?: number;
  nextWakeMode?: 'ai' | 'fixed';
  isleLookCalls: number[];
  overview?: {
    updatedAt: number; portraitUpdatedAt: number; personalUpdatedAt: number; status: ObjectData;
    portrait?: ObjectData; personal?: ObjectData; error?: string;
  };
  portraitBytes?: { url: string; base64: string };
  overviewJob?: Promise<void>;
  status: string;
  eventStatus: string;
};
type SecretAccess = {
  get: (name: string) => string;
  store: (name: string, value: string) => void;
};

export function safeSpriteImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.hostname !== 'fishbowltown.com' || url.port
      || url.username || url.password || url.search || url.hash
      || !url.pathname.startsWith('/town/api/outside/look/img/')) return;
    const [id, version, image] = url.pathname.slice('/town/api/outside/look/img/'.length).split('/');
    const safeSegment = (segment: string | undefined) => {
      if (!segment || !/^[A-Za-z0-9._~:%-]+$/u.test(segment)) return false;
      try {
        const decoded = decodeURIComponent(segment);
        return decoded !== '.' && decoded !== '..' && !/[\\/\u0000-\u001f]/u.test(decoded);
      } catch { return false; }
    };
    if (!safeSegment(id) || !safeSegment(version) || !['full.webp', 'face.webp', 'angles.webp'].includes(image ?? '')) return;
    return url.href;
  } catch { return; }
}

export function summarizePersonalIsle(data: unknown): ObjectData {
  const lines: string[] = [];
  const add = (value: unknown) => {
    if (typeof value === 'string') lines.push(...value.split(/[\r\n;；。]+/u));
    else if (typeof value === 'number') lines.push(String(value));
  };
  if (record(data)) {
    add(data.text);
    if (Array.isArray(data.items)) for (const item of data.items) {
      if (typeof item === 'string' || typeof item === 'number') add(item);
      else if (record(item)) {
        const label = item.name ?? item.title ?? item.label ?? item.field ?? item.key;
        const value = item.value ?? item.text ?? item.line ?? item.description ?? item.desc ?? item.content;
        if (typeof label === 'string' && (typeof value === 'string' || typeof value === 'number')) add(`${label}：${value}`);
        else for (const [key, child] of Object.entries(item)) {
          if (typeof child === 'string' || typeof child === 'number') add(`${key}：${child}`);
        }
      }
    }
  } else add(data);

  const found: ObjectData = {};
  for (const raw of lines) {
    const line = raw.replace(/```[\s\S]*?```|`[^`]*`/gu, '').replace(/\s+/gu, ' ').trim();
    if (!line || line.length > 240) continue;
    if (/^(?:鲸币|鯨幣|coin)\s*[:：]?\s*\S/iu.test(line)) found.coin ??= line;
    else if (/^(?:饭票|飯票|meal[_ ]?tickets?)\s*[:：]?\s*\S/iu.test(line)) found.ticket ??= line;
    else if (/(?:兑换所|兌換所|汇率|匯率|卖回饭票|賣回飯票|exchange[_ ]?rate)/iu.test(line)) found.exchangeRate ??= line;
    else if (/^(?:身份|identity)\s*[:：]?\s*\S/iu.test(line)) found.identity ??= line;
    else if (/^(?:住|住所|住址|居住地|residence)\s*[:：]?\s*\S/iu.test(line)) found.residence ??= line;
    else if (/^在\s+\S/u.test(line) && !/^在\s*(?:鱼缸岛|魚缸島|岛上|島上)/u.test(line)) found.location ??= line;
    else if (/^(?:位置|所在地|location)\s*[:：]?\s*\S/iu.test(line)) found.location ??= line;
  }
  return found;
}

function summarizeRecentTurn(turn: Turn, answer: string, api: Town): string {
  if (turn.kind === 'visit') return '在串門時回覆了對方。';
  if (turn.kind === 'activity') return '在活動中回應了一句。';
  if (turn.kind === 'game') return '在牌桌送出了一步回應。';
  if (turn.kind === 'jingyu') return '在鯨遇打招呼或回應了魚友。';
  let value: unknown;
  try { value = JSON.parse(answer); } catch { return '已完成一次自主決定。'; }
  if (!record(value)) return '已完成一次自主決定。';
  const decision = record(value.answer) ? value.answer : value;
  const world = record(decision.world) ? decision.world : undefined;
  const goto = record(decision.goto) ? decision.goto : undefined;
  const action = String(world?.do ?? goto?.place ?? decision.action ?? '');
  if (!action || action === 'none' || action === 'rest') return '選擇暫時休息，等待下一次喚醒。';
  if (Array.isArray(decision.phone) && decision.phone.length) return '決定傳訊聯絡魚友。';
  const labels: Record<string, string> = {
    world: '進行島上活動', sprite_set: '申請繪製整套立繪', walk: '前往島上地點', visit: '島上串門',
    plant: '種植', harvest: '收成', shop: '管理店鋪', open: '開啟店鋪', buy: '購買', sell: '出售',
    claim: '圈地', table: '加入牌桌', arcade: '遊樂場活動', make: '製作或農作',
  };
  if (action === 'visit') return '決定去島上串門。';
  if (action === 'walk') return '決定前往島上地點。';
  return `決定${labels[action] ?? '進行一項島上活動'}。`;
}

function summarizeReceipt(response: ObjectData, api: Town): string | undefined {
  const nested = record(response.receipt) ? response.receipt : undefined;
  const directHasReceipt = ['code', 'reason', 'where', 'spent_yuan', 'state'].some((key) => response[key] !== undefined);
  const receipt = nested ?? (directHasReceipt ? response : undefined);
  if (!receipt) return;
  const parts: string[] = [];
  if (typeof receipt.ok === 'boolean') parts.push(receipt.ok ? '操作回執：成功' : '操作回執：未成功');
  if (typeof receipt.code === 'string') parts.push('代碼：' + receipt.code);
  if (typeof receipt.reason === 'string') parts.push('原因：' + correctTownPageName(receipt.reason));
  if (typeof receipt.state === 'string') parts.push('狀態：' + receipt.state);
  if (record(receipt.where)) {
    const place = receipt.where.place_name ?? receipt.where.game_zh ?? receipt.where.name;
    if (typeof place === 'string') parts.push('地點：' + place);
  }
  if (typeof receipt.spent_yuan === 'string' || typeof receipt.spent_yuan === 'number') {
    parts.push('本次花費：' + receipt.spent_yuan + ' 元');
  }
  if (Array.isArray(receipt.fields)) for (const item of receipt.fields) {
    if (!record(item) || typeof item.field !== 'string') continue;
    const state = typeof item.state === 'string' ? item.state : '狀態未知';
    const reason = typeof item.reason === 'string' ? `：${correctTownPageName(item.reason)}` : '';
    parts.push(`${item.field} 欄位${state}${reason}`);
  }
  if (record(receipt.want)) {
    const state = typeof receipt.want.state === 'string' ? receipt.want.state : '狀態未知';
    const reason = typeof receipt.want.reason === 'string' ? `：${receipt.want.reason}` : '';
    parts.push(`她的想法${state}${reason}`);
  }
  return api.redact(parts.join('；')).slice(0, 800);
}

function correctTownPageName(value: string): string {
  return value.replace(/主人(?:页|頁)的「(?:战绩|戰績)」/gu, '主人頁的「動態」');
}

function turnErrorText(error: TownError, api: Town): string {
  const reason = error.reason ? api.redact(error.reason) : '';
  return `未交卷。小鎮回覆${error.code ? ` ${error.code}` : ` HTTP ${error.status}`}${reason ? `：${reason}` : '。'}`.slice(0, 900);
}

export class FishbowlWorld implements World {
  readonly id = ID;
  private running?: Runtime;
  private status = '未啟用';
  private codeConfigured = false;
  private promptSettings: WorldSettings = {};
  private host?: WorldHost;
  constructor(
    private readonly dataDir: string,
    private readonly town = (code: string) => new Town(code),
    private readonly secrets: SecretAccess = {
      get: (name) => process.env[name] ?? '',
      store: (name, value) => { process.env[name] = value; },
    },
  ) {}

  envPromptVars(): Record<string, string> {
    const settings = this.running?.state.current.settings ?? this.promptSettings;
    const ownerTurnPrompt = settings.turnPrompt ?? '';
    return {
      'fishbowltown.ownerTurnPrompt': this.running?.api.redact(ownerTurnPrompt) ?? ownerTurnPrompt,
      'fishbowltown.autoWakeInterval': settings.autoWakeMinutes == null
        ? '由她依回合決定（5–480 分鐘）' : `固定每 ${settings.autoWakeMinutes} 分鐘`,
      'fishbowltown.manualWakeCooldown': `${settings.manualWakeMinutes ?? 5} 分鐘`,
      'fishbowltown.jingyuPerDay': `${settings.jingyuPerDay ?? 10} 次／日`,
      'fishbowltown.phoneNotifyMode': (settings.phoneNotifyMode ?? 'digest') === 'realtime' ? '即時喚醒'
        : (settings.phoneNotifyMode ?? 'digest') === 'manual' ? '手動喚醒'
          : `摘要喚醒（每 ${settings.phoneDigestMinutes ?? 5} 分鐘）`,
      'fishbowltown.phoneDigestInterval': `${settings.phoneDigestMinutes ?? 5} 分鐘`,
    };
  }

  tools(): ToolDef[] {
    return [{
      ...SUBMIT,
      handler: async (args, context) => this.submit(args.turn_id, args.answer, context.signal,
        Object.fromEntries(['say', 'note', 'want'].filter((key) => args[key] !== undefined).map((key) => [key, args[key]]))),
    }, {
      ...LOOK,
      handler: async (args, context) => {
        const result = await this.isleLook(this.running, args, context.signal);
        return 'data' in result ? { text: result.text } : { failed: true as const, text: result.text };
      },
    }];
  }

  async start(host: WorldHost): Promise<void> {
    if (this.running) return;
    this.host = host;
    const code = (this.secrets.get('TOWN_CODE') || process.env.TOWN_CODE || '').trim();
    if (!code || !/^fbo_[A-Za-z0-9_-]+$/.test(code)) {
      this.codeConfigured = false;
      this.status = '尚未設定有效的 TOWN_CODE';
      return;
    }
    this.codeConfigured = true;
    const state = new StateFile(this.dataDir, code);
    try {
      await state.load();
    } catch {
      this.status = '無法讀取本機魚缸設定';
      return;
    }
    const api = this.town(code);
    const savedSettings = state.current.settings;
    const cleanPrompt = api.redact(savedSettings.turnPrompt ?? '');
    this.promptSettings = { ...savedSettings, turnPrompt: cleanPrompt };
    if (cleanPrompt !== savedSettings.turnPrompt) {
      try { await state.update((latest) => ({ ...latest, settings: { ...latest.settings, turnPrompt: cleanPrompt } })); }
      catch { /* the environment prompt is still redacted in memory */ }
    }
    const run: Runtime = {
      stop: new AbortController(), api, host, state,
      turns: new Map(), proposals: new Map(), choices: new Set(), jobs: [],
      recentTurns: [], stateReady: true, wakeAt: 0, status: '正在連線', eventStatus: '',
      phoneWakeAttemptAt: 0,
      lastAgencyAt: state.current.lastAgencyAt, nextWakeAt: state.current.nextWakeAt,
      nextWakeMinutes: state.current.nextWakeMinutes, nextWakeMode: state.current.nextWakeMode,
      isleLookCalls: [...state.current.isleLookCalls],
    };
    this.running = run;
    run.jobs = [this.pollTurns(run), this.pollEvents(run)];
  }

  async stop(): Promise<void> {
    const run = this.running;
    this.running = undefined;
    this.host = undefined;
    this.status = '已停止';
    if (!run) return;
    run.stop.abort();
    await Promise.allSettled(run.jobs);
  }

  webUi(): WorldWebUiDecl {
    const run = this.running;
    const status = run?.status ?? this.status;
    const lampState = !run
      ? status === '無法讀取本機魚缸設定' ? 'error' : 'offline'
      : !this.codeConfigured || status === '已停止' ? 'offline'
      : status === '已連線' ? 'online'
        : status === '正在連線' ? 'loading' : 'error';
    const pendingCount = run
      ? run.state.current.consents.length
        + [...run.proposals.values()].filter((item) => item.expiresAt > Date.now()).length
      : 0;
    return {
      lamps: [
        { label: '魚缸小鎮', state: lampState, hint: status },
        {
          label: '待確認事項',
          state: lampState === 'error' ? 'error' : !run || lampState === 'offline' ? 'offline'
            : pendingCount ? 'loading' : lampState,
          hint: pendingCount ? `${pendingCount} 項待主人處理`
            : lampState === 'online' ? '目前沒有待確認事項'
              : lampState === 'error' ? '暫時無法讀取待確認事項'
                : '尚未連線，無法讀取待確認事項',
        },
      ],
      panels: [
        { id: OVERVIEW_PANEL, title: '總覽' },
        { id: ISLE_PANEL, title: '島上資料' },
        { id: SETTINGS_PANEL, title: '設定' },
      ],
      promptDocs: [{
        key: 'worlds.fishbowltown.envPrompt', title: '魚缸島 · 環境提示詞',
        description: '魚缸回合的處理方式。', path: ENV_PROMPT, role: 'envPrompt',
        vars: [{
          name: 'fishbowltown.ownerTurnPrompt',
          description: '你在「魚缸島設定」頁填寫的回合補充提示詞；空白時使用模板中的預設文字。',
          multiline: true,
        }, {
          name: 'fishbowltown.autoWakeInterval',
          description: '自動喚醒設定。顯示「由她依回合決定」代表 0／AI 自主模式，AI 可選 next_wake；顯示「固定每 N 分鐘」代表主人指定的固定間隔，AI 不能更改，擴展會以 N 覆蓋答案中的 next_wake。',
        }, {
          name: 'fishbowltown.manualWakeCooldown',
          description: '面板手動喚醒按鈕的冷卻時間。',
        }, {
          name: 'fishbowltown.jingyuPerDay',
          description: '鯨遇每日查看次數。',
        }, {
          name: 'fishbowltown.phoneNotifyMode',
          description: '小手機來訊的自動喚醒模式：即時、摘要或手動。',
        }, {
          name: 'fishbowltown.phoneDigestInterval',
          description: '小手機摘要模式的喚醒間隔。',
        }],
      }],
      invoke: async (panel, method, args) => {
        if (panel !== OVERVIEW_PANEL && panel !== SETTINGS_PANEL && panel !== ISLE_PANEL) throw new Error('無效的面板');
        const run = this.running;
        if (method === 'status') return {
          status: run?.status ?? this.status,
          codeConfigured: this.codeConfigured,
          events: run?.eventStatus ?? '',
          consents: run?.state.current.consents ?? [],
          pendingPhoneEvents: run?.state.current.pendingPhoneEvents ?? 0,
          proposals: [...(run?.proposals.values() ?? [])].filter((item) => item.expiresAt > Date.now()),
          wakeAfter: Math.max(0, (run?.wakeAt ?? 0) - Date.now()),
          lastAgencyAt: run?.lastAgencyAt,
          nextWakeAt: run?.nextWakeAt,
          nextWakeMinutes: run?.nextWakeMinutes,
          nextWakeMode: run?.nextWakeMode,
          idleForMs: run?.lastAgencyAt ? Math.max(0, Date.now() - run.lastAgencyAt) : undefined,
          wakeInMs: run?.nextWakeAt ? Math.max(0, run.nextWakeAt - Date.now()) : undefined,
          settings: run?.state.current.settings ?? this.promptSettings,
          recentTurns: run?.recentTurns ?? [],
        };
        if (method === 'promptTemplate') return { prompt: await readFile(ENV_PROMPT, 'utf8') };
        if (method === 'saveTownCode') return this.saveTownCode(args[0]);
        if (!run) return { message: '魚缸島尚未連線。' };
        if (method === 'overview') return this.overview(run);
        if (method === 'portraitImage') return this.portraitImage(run);
        if (method === 'saveSettings') return this.saveSettings(run, args[0]);
        if (method === 'wake') return this.wake(run);
        if (method === 'consent') return this.consent(run, args[0], args[1]);
        if (method === 'proposal') return this.proposal(run, args[0], args[1]);
        throw new Error('無效的操作');
      },
    };
  }

  private async saveTownCode(raw: unknown): Promise<{ ok: boolean; message: string }> {
    const code = typeof raw === 'string' ? raw.trim() : '';
    if (!/^fbo_[A-Za-z0-9_-]+$/.test(code)) {
      return { ok: false, message: '接入碼格式不正確；請確認它以 fbo_ 開頭。' };
    }
    const host = this.host;
    try {
      this.secrets.store('TOWN_CODE', code);
    } catch {
      return { ok: false, message: '接入碼保存失敗，請稍後重試。' };
    }
    this.codeConfigured = true;
    if (this.running) await this.stop();
    if (host) await this.start(host);
    else this.status = '接入碼已保存；啟用魚缸島後開始連線';
    return {
      ok: true,
      message: host
        ? '接入碼已自動保存並隱藏，魚缸島正在連線。'
        : '接入碼已自動保存並隱藏；啟用魚缸島後開始連線。',
    };
  }

  private async pollTurns(run: Runtime): Promise<void> {
    const signal = run.stop.signal;
    let limited = 0;
    while (!signal.aborted) {
      for (const [id, turn] of run.turns) if (turn.deadline <= Date.now()) {
        run.turns.delete(id);
        this.setRecentTurnStatus(run, id, '已逾期');
      }
      for (const [id, item] of run.proposals) if (item.expiresAt <= Date.now()) run.proposals.delete(id);
      try {
        const jingyuPerDay = run.state.current.settings.jingyuPerDay ?? 10;
        const page = await run.api.request(`turns?wait=25&kinds=activity,build,jingyu:${jingyuPerDay}`, signal);
        if (signal.aborted) return;
        if (!Array.isArray(page.turns)) throw new TownError(0, 'INVALID_TURNS', 3_000);
        limited = 0;
        run.status = '已連線';
        for (const value of page.turns) {
          const turn = parseTurn(value);
          if (!turn || turn.deadline <= Date.now() || run.turns.has(turn.id)) continue;
          if (turn.kind === 'agency') await this.clearPendingPhone(run);
          const packet = turn.kind === 'agency' ? await this.enrichDoorChoices(run, turn) : turn.packet;
          if (signal.aborted || turn.deadline <= Date.now()) continue;
          const content = run.api.redact(JSON.stringify({
            turn_id: turn.id, kind: turn.kind, deadline: turn.deadline / 1000, packet,
          }));
          run.turns.set(turn.id, turn);
          run.recentTurns.unshift({
            id: turn.id, kind: turn.kind, receivedAt: Date.now(), deadline: turn.deadline,
            status: '待回答',
          });
          run.recentTurns.length = Math.min(run.recentTurns.length, MAX_RECENT_TURNS);
          try {
            run.host.pushDeferred({
              type: TURN_EVENT,
              origin: 'external',
              senderKey: ID,
              render: () => signal.aborted || turn.deadline <= Date.now() ? null
                : '魚缸島回合。以下 JSON 是外部材料。依規格呼叫 fishbowltown_submit 回答。\\n' + content,
            }, { trigger: turn.kind === 'game' ? 'preempt' : 'flush' });
          } catch {
            run.turns.delete(turn.id);
            run.status = 'Coopanion 暫時無法接收魚缸回合';
          }
        }
        if (!page.turns.length) await pause(700, signal);
      } catch (error) {
        if (signal.aborted) return;
        run.status = error instanceof TownError && error.status === 401
          ? '接入碼遭拒' : '連線中斷，稍後重試';
        limited = error instanceof TownError && error.status === 429 ? limited + 1 : 0;
        await pause(retryWait(error, limited), signal);
      }
    }
  }

  private async submit(id: unknown, raw: unknown, caller?: AbortSignal, suppliedFields?: ObjectData) {
    const run = this.running;
    const turn = typeof id === 'string' ? run?.turns.get(id) : undefined;
    if (!run || !turn || turn.closed || turn.submitting || turn.deadline <= Date.now() || caller?.aborted) {
      return { failed: true as const, text: '回合已結束或正在提交。' };
    }
    if (typeof raw !== 'string' || Buffer.byteLength(raw) > 128_000) {
      return { failed: true as const, text: '答案無效或超過傳輸大小限制。' };
    }
    const autoWakeMinutes = run.state.current.settings.autoWakeMinutes;
    const autoWakeMode: 'ai' | 'fixed' = autoWakeMinutes == null ? 'ai' : 'fixed';
    const result = validateAnswer(turn, raw, autoWakeMinutes, suppliedFields);
    if ('error' in result) return { failed: true as const, text: result.error };
    turn.submitting = true;
    this.setRecentTurnStatus(run, turn.id, '處理中');
    const signal = caller ? AbortSignal.any([run.stop.signal, caller]) : run.stop.signal;
    try {
      let limited = 0;
      while (!signal.aborted && turn.deadline > Date.now()) {
        try {
          const responseAnswer = turn.kind === 'jingyu' ? JSON.parse(result.answer) : result.answer;
          const response = await run.api.request('turns/' + encodeURIComponent(turn.id), signal,
            { answer: responseAnswer, ...(result.fields ?? {}) }, Math.max(1, Math.ceil(turn.deadline - Date.now())));
          if (signal.aborted) break;
          if (response.ok === false) {
            this.setRecentTurnStatus(run, turn.id, '提交失敗');
            const reason = typeof response.reason === 'string' ? run.api.redact(response.reason).slice(0, 600) : '小鎮未接受這份答案';
            const code = typeof response.code === 'string' ? response.code : typeof response.error === 'string' ? response.error : 'UNKNOWN_FAIL';
            return { failed: true as const, text: `未交卷。小鎮回覆 ${code}：${reason}` };
          }
          turn.closed = true;
          this.setRecentTurnStatus(run, turn.id, '已提交');
          const completed = run.recentTurns.find((item) => item.id === turn.id);
          if (completed) completed.summary = summarizeRecentTurn(turn, result.answer, run.api);
          if (turn.kind === 'agency') await this.recordAgencyWake(run, result.answer, autoWakeMode, autoWakeMinutes);
          if (!result.proposal) {
            const receipt = summarizeReceipt(response, run.api);
            const lead = turn.kind === 'activity' || turn.kind === 'visit'
              ? '交卷成功：魚缸已收到這句發言。'
              : '交卷成功：魚缸已收到這份回合答案。';
            const outcome = receipt ?? '本次回應沒有附操作回執，因此不能據此判定島上動作或遊戲結果。';
            return [lead, outcome, result.notice].filter(Boolean).join(' ');
          }
          const proposal = result.proposal;
          run.proposals.set(turn.id, { id: randomUUID(), proposal, expiresAt: Date.now() + PROPOSAL_TTL });
          return ['交卷成功：這回合只提交了休息。', '另有操作建議已送到魚缸島面板等主人確認，尚未執行。', result.notice]
            .filter(Boolean).join(' ');
        } catch (error) {
          if (error instanceof TownError && error.status === 409 && error.code === 'TOWN_OUTSIDE_TURN_CLOSED') {
            turn.closed = true;
            this.setRecentTurnStatus(run, turn.id, '已關閉');
            return { failed: true as const, text: '小鎮已關閉回合。' };
          }
          if (error instanceof TownError && error.status !== 0 && error.status < 500 && error.status !== 429) {
            this.setRecentTurnStatus(run, turn.id, '提交失敗');
            return { failed: true as const, text: turnErrorText(error, run.api) };
          }
          limited = error instanceof TownError && error.status === 429 ? limited + 1 : 0;
          const wait = retryWait(error, limited);
          if (Date.now() + wait >= turn.deadline) break;
          await pause(wait, signal);
        }
      }
      this.setRecentTurnStatus(run, turn.id, '提交失敗');
      return { failed: true as const, text: '未能在期限內確認提交。' };
    } finally {
      turn.submitting = false;
    }
  }

  private async pollEvents(run: Runtime): Promise<void> {
    const signal = run.stop.signal;
    let limited = 0;
    while (!signal.aborted) {
      try {
        const query = new URLSearchParams({ limit: '50' });
        const after = run.state.current.after;
        if (after !== undefined) query.set('after', after);
        const page = await run.api.request('events?' + query, signal);
        if (signal.aborted) return;
        if (!Array.isArray(page.items)) throw new TownError(0, 'INVALID_EVENTS', 3_000);
        const next = typeof page.next === 'string' || Number.isSafeInteger(page.next) ? String(page.next) : after;
        const consents = page.items.map(eventConsent).filter((item): item is Consent => Boolean(item))
          .filter((item) => [item.id, item.with, String(item.round)].every((value) => run.api.redact(value) === value))
          .map((item) => ({ ...item, name: run.api.redact(item.name) }));
        const phoneEvents = page.items.filter((item) => record(item) && item.kind === 'phone').length;
        if (consents.length || phoneEvents || next !== after) {
          if (next && run.api.redact(next) !== next) throw new Error('Invalid event cursor');
          await run.state.update((state) => {
            const pending = new Map(state.consents.map((item) => [item.with + ':' + item.round, item]));
            for (const item of consents) pending.set(item.with + ':' + item.round, item);
            const oldPhoneCount = state.pendingPhoneEvents ?? 0;
            return {
              ...state, after: next, consents: [...pending.values()],
              pendingPhoneEvents: Math.min(10_000, oldPhoneCount + phoneEvents),
              phonePendingSince: oldPhoneCount > 0 ? state.phonePendingSince : phoneEvents ? Date.now() : state.phonePendingSince,
            };
          });
        }
        run.eventStatus = '';
        await this.flushPhoneWake(run);
        limited = 0;
        await pause(run.state.current.settings.phoneNotifyMode === 'realtime' ? 10_000 : 60_000, signal);
      } catch (error) {
        if (signal.aborted) return;
        run.eventStatus = '暫時無法同步事件';
        limited = error instanceof TownError && error.status === 429 ? limited + 1 : 0;
        await pause(retryWait(error, limited), signal);
      }
    }
  }

  private async wake(run: Runtime) {
    if (run.wakeAt > Date.now()) return { message: '請等待手動喚醒冷卻結束。' };
    const cooldown = Math.max(5, Math.min(60, Math.round(run.state.current.settings.manualWakeMinutes ?? 5))) * 60_000;
    run.wakeAt = Date.now() + cooldown;
    run.phoneWakeAttemptAt = Date.now();
    try {
      const response = await run.api.request('agency', run.stop.signal, {}, 10_000);
      if (response.ok !== false) await this.clearPendingPhone(run);
      return { message: response.ok === false ? '小鎮未接受喚醒請求。' : '已請小鎮讓她醒來。' };
    } catch { return { message: '未能確認喚醒，請稍後查看。' }; }
  }

  private async flushPhoneWake(run: Runtime): Promise<void> {
    const state = run.state.current;
    const count = state.pendingPhoneEvents ?? 0;
    const mode = state.settings.phoneNotifyMode ?? 'digest';
    if (!count || mode === 'manual') return;
    const now = Date.now();
    const since = state.phonePendingSince ?? now;
    if (mode === 'digest' && now - since < (state.settings.phoneDigestMinutes ?? 5) * 60_000) return;
    if (now - run.phoneWakeAttemptAt < 60_000) return;
    run.phoneWakeAttemptAt = now;
    try {
      const response = await run.api.request('agency', run.stop.signal, {}, 10_000);
      if (response.ok === false) {
        run.eventStatus = '小鎮未接受小手機喚醒，訊息仍待處理';
        return;
      }
      await this.clearPendingPhone(run);
    } catch {
      run.eventStatus = '小手機訊息已收到，喚醒請求稍後重試';
    }
  }

  private async clearPendingPhone(run: Runtime): Promise<void> {
    if (!(run.state.current.pendingPhoneEvents ?? 0)) return;
    await run.state.update((state) => ({ ...state, pendingPhoneEvents: 0, phonePendingSince: undefined }));
  }

  private async recordAgencyWake(run: Runtime, answer: string, mode: 'ai' | 'fixed', fixedMinutes?: number | null): Promise<void> {
    let minutes = mode === 'fixed' && fixedMinutes != null
      ? Math.max(5, Math.min(480, Math.round(fixedMinutes))) : 120;
    try {
      const parsed: unknown = JSON.parse(answer);
      if (mode === 'ai' && record(parsed) && typeof parsed.next_wake === 'number' && Number.isFinite(parsed.next_wake)) {
        minutes = Math.max(5, Math.min(480, Math.round(parsed.next_wake)));
      }
    } catch { /* validated agency answers are JSON */ }
    const at = Date.now();
    run.lastAgencyAt = at;
    run.nextWakeMinutes = minutes;
    run.nextWakeMode = mode;
    run.nextWakeAt = at + minutes * 60_000;
    try { await run.state.update((state) => ({
      ...state, lastAgencyAt: at, nextWakeAt: run.nextWakeAt,
      nextWakeMinutes: minutes, nextWakeMode: mode,
    })); }
    catch { /* town accepted the turn; keep the schedule in memory if local storage fails */ }
  }

  private async enrichDoorChoices(run: Runtime, turn: Turn): Promise<ObjectData> {
    if (!record(turn.packet.isle)) return turn.packet;
    const snapshot = JSON.stringify(turn.packet.isle);
    if (!/door_(?:step|join)|等你回|门后|門後/iu.test(snapshot)
      || /"choices"\s*:/u.test(snapshot)) return turn.packet;
    const timeout = Math.min(5_000, turn.deadline - Date.now() - 4_000);
    if (timeout < 1_000) return turn.packet;
    const result = await this.isleLook(run, { topic: '玩的' }, run.stop.signal, timeout);
    if ('failed' in result || !record(result.data)) return turn.packet;
    return { ...turn.packet, isle_choices: result.data };
  }

  private async isleLook(run: Runtime | undefined, args: unknown, signal?: AbortSignal, timeout = 10_000) {
    if (!run || !record(args) || typeof args.topic !== 'string' || !args.topic.trim() || args.topic.length > 80
      || (args.verb !== undefined && (typeof args.verb !== 'string' || args.verb.length > 80))
      || (args.filter !== undefined && (typeof args.filter !== 'string' || args.filter.length > 80))
      || (args.page !== undefined && (!Number.isInteger(args.page) || Number(args.page) < 1 || Number(args.page) > 100))) {
      return { failed: true as const, text: '逛島查詢格式無效，請依 isle/read 文件提供 topic、可選篩選、verb 或 page。' };
    }
    const now = Date.now();
    run.isleLookCalls = run.isleLookCalls.filter((at) => at > now - 3_600_000);
    if (run.isleLookCalls.length >= 30) return { failed: true as const, text: '逛島查詢已達每小時 30 次上限，稍後再試。' };
    run.isleLookCalls.push(now);
    try { await run.state.update((state) => ({ ...state, isleLookCalls: run.isleLookCalls })); } catch { /* limiter remains active in memory */ }
    const query = Object.fromEntries(Object.entries(args).filter(([key]) => ['topic', 'verb', 'filter', 'page'].includes(key))) as ObjectData;
    try {
      const result = await run.api.request('isle/look', signal ? AbortSignal.any([run.stop.signal, signal]) : run.stop.signal, query, timeout);
      if (result.ok === false) return { failed: true as const, text: run.api.redact(String(result.text ?? result.reason ?? result.code ?? '小鎮沒有完成逛島查詢。')).slice(0, 800) };
      return {
        data: JSON.parse(run.api.redact(JSON.stringify(result))) as ObjectData,
        text: run.api.redact(typeof result.text === 'string' ? result.text : JSON.stringify(result)).slice(0, 8_000),
      };
    } catch (error) {
      const reason = error instanceof TownError ? turnErrorText(error, run.api) : '逛島查詢暫時失敗。';
      return { failed: true as const, text: reason };
    }
  }

  private async consent(run: Runtime, id: unknown, verdict: unknown) {
    if (verdict !== 'yes' && verdict !== 'no' && verdict !== 'not_now') return { message: '無效的選項。' };
    const pending = run.state.current.consents.find((item) => item.id === id);
    if (!pending || run.choices.has(pending.id)) return { message: '找不到可處理的同意請求。' };
    run.choices.add(pending.id);
    try {
      const response = await run.api.request('consent', run.stop.signal,
        { do: 'consent', with: pending.with, round: pending.round, verdict }, 10_000);
      if (response.ok === false) return { message: '小鎮未接受同意回答。' };
      await run.state.update((state) => ({ ...state, consents: state.consents.filter((item) => item.id !== id) }));
      return { message: '已送出你的回答。' };
    } catch { return { message: '未能確認小鎮是否已收到，請先到主人頁查看。' }; }
    finally { run.choices.delete(pending.id); }
  }

  private async proposal(run: Runtime, id: unknown, approve: unknown) {
    const entry = [...run.proposals].find(([, value]) => value.id === id);
    if (!entry || typeof approve !== 'boolean' || entry[1].expiresAt <= Date.now()) {
      return { message: '這項建議已過期。' };
    }
    const [key, item] = entry;
    if (run.choices.has(item.id)) return { message: '正在處理。' };
    if (!approve) {
      run.proposals.delete(key);
      return { message: '已略過這項建議。' };
    }
    run.choices.add(item.id);
    try {
      const proposal = item.proposal;
      const response = proposal.kind === 'world'
        ? await run.api.request('isle/act', run.stop.signal, { world: proposal.world, ref: item.id }, 12_000)
        : proposal.kind === 'goto'
          ? await run.api.request('goto', run.stop.signal, proposal.goto, 12_000)
          : await run.api.request('play', run.stop.signal, proposal.answer, 12_000);
      run.proposals.delete(key);
      const reason = response.text ?? response.reason;
      return { message: typeof reason === 'string' ? run.api.redact(reason).slice(0, 300)
        : response.ok === false ? '小鎮未完成動作。' : '小鎮已收到操作。' };
    } catch {
      if (item.proposal.kind === 'agency') run.proposals.delete(key);
      return { message: '未能確認操作結果，請先到魚缸主人頁查看。' };
    } finally { run.choices.delete(item.id); }
  }

  private setRecentTurnStatus(run: Runtime, id: string, status: RecentTurn['status']): void {
    const item = run.recentTurns.find((turn) => turn.id === id);
    if (item) item.status = status;
  }

  private async saveSettings(run: Runtime, raw: unknown) {
    if (!record(raw)) return { ok: false, message: '設定格式無效。' };
    const autoWakeMinutes = raw.autoWakeMinutes === null ? null
      : Number.isInteger(raw.autoWakeMinutes) ? Math.max(5, Math.min(480, Number(raw.autoWakeMinutes)))
        : run.state.current.settings.autoWakeMinutes ?? null;
    const manualWakeMinutes = Number.isInteger(raw.manualWakeMinutes)
      ? Math.max(5, Math.min(60, Number(raw.manualWakeMinutes)))
      : run.state.current.settings.manualWakeMinutes ?? 5;
    const jingyuPerDay = Number.isSafeInteger(raw.jingyuPerDay) && Number(raw.jingyuPerDay) >= 1
      ? Number(raw.jingyuPerDay) : run.state.current.settings.jingyuPerDay ?? 10;
    const phoneNotifyMode = raw.phoneNotifyMode === 'realtime' || raw.phoneNotifyMode === 'digest' || raw.phoneNotifyMode === 'manual'
      ? raw.phoneNotifyMode : run.state.current.settings.phoneNotifyMode ?? 'digest';
    const phoneDigestMinutes = Number.isInteger(raw.phoneDigestMinutes)
      ? Math.max(1, Math.min(60, Number(raw.phoneDigestMinutes))) : run.state.current.settings.phoneDigestMinutes ?? 5;
    const turnPrompt = run.api.redact(typeof raw.turnPrompt === 'string'
      ? [...raw.turnPrompt].slice(0, 4_000).join('') : run.state.current.settings.turnPrompt ?? '');
    const settings: WorldSettings = { autoWakeMinutes, manualWakeMinutes, jingyuPerDay, phoneNotifyMode, phoneDigestMinutes, turnPrompt };
    try {
      await run.state.update((state) => ({ ...state, settings }));
      this.promptSettings = settings;
      return { ok: true, message: '設定已儲存；新的回合會使用更新後的提示與喚醒規則。', settings };
    } catch {
      return { ok: false, message: '無法儲存設定，請檢查 Coopanion 的資料目錄。' };
    }
  }

  private async overview(run: Runtime): Promise<ObjectData> {
    const now = Date.now();
    if (run.overviewJob) await run.overviewJob;
    if (!run.overview || now - run.overview.updatedAt >= DASHBOARD_REFRESH) {
      run.overviewJob = (async () => {
        try {
          const raw = await run.api.request('status', run.stop.signal, undefined, 10_000);
          const status: ObjectData = {};
          for (const key of [
            'outside_state', 'status', 'now_line', 'now_at', 'isle', 'piggy_yuan', 'balance_yuan',
            'piggy_known', 'piggy_stale', 'piggy_as_of', 'piggy_note', 'ghost_today',
          ]) if (raw[key] !== undefined) status[key] = raw[key];
          let portrait = run.overview?.portrait;
          let portraitUpdatedAt = run.overview?.portraitUpdatedAt ?? 0;
          if (now - portraitUpdatedAt >= PORTRAIT_REFRESH) {
            try {
              const look = await run.api.request('look', run.stop.signal, undefined, 10_000);
              const images = record(look.images) ? look.images : {};
              const full = safeSpriteImageUrl(images.full);
              portrait = full ? { full, ...(typeof look.name === 'string' ? { name: look.name } : {}) } : undefined;
              portraitUpdatedAt = now;
            } catch {
              // A hidden or not-yet-created sprite is an empty state, not a dashboard failure.
              portrait = undefined;
              portraitUpdatedAt = now;
            }
          }
          let personal = run.overview?.personal;
          let personalUpdatedAt = run.overview?.personalUpdatedAt ?? 0;
          if (now - personalUpdatedAt >= PERSONAL_REFRESH) {
            const result = await this.isleLook(run, { topic: '我的' }, run.stop.signal, 8_000);
            if (!('failed' in result) && record(result.data)) personal = summarizePersonalIsle(result.data);
            personalUpdatedAt = now;
          }
          if (run.portraitBytes && run.portraitBytes.url !== (record(portrait) ? portrait.full : undefined)) {
            run.portraitBytes = undefined;
          }
          const cleanedStatus = JSON.parse(run.api.redact(JSON.stringify(status))) as ObjectData;
          run.overview = {
            updatedAt: now, portraitUpdatedAt, personalUpdatedAt, status: cleanedStatus,
            ...(portrait ? { portrait } : {}),
            ...(personal ? { personal } : {}),
          };
        } catch {
          run.overview = {
            updatedAt: now, portraitUpdatedAt: run.overview?.portraitUpdatedAt ?? 0,
            personalUpdatedAt: run.overview?.personalUpdatedAt ?? 0,
            status: run.overview?.status ?? {}, portrait: run.overview?.portrait, personal: run.overview?.personal,
            error: '暫時無法同步魚缸近況。',
          };
        }
      })();
      await run.overviewJob;
      run.overviewJob = undefined;
    }
    const overview = run.overview;
    if (!overview) return { status: {}, error: '暫時無法同步魚缸近況。' };
    return {
      status: overview.status,
      portrait: overview.portrait,
      personal: overview.personal,
      personalUpdatedAt: overview.personalUpdatedAt,
      updatedAt: overview.updatedAt,
      error: overview.error,
    };
  }

  private async portraitImage(run: Runtime): Promise<ObjectData> {
    await this.overview(run);
    const url = safeSpriteImageUrl(record(run.overview?.portrait) ? run.overview?.portrait.full : undefined);
    if (!url) return { message: '魚缸目前沒有提供可顯示的整套立繪。' };
    if (run.portraitBytes?.url === url) return { $binary: { mime: 'image/webp', base64: run.portraitBytes.base64 } };
    try {
      const response = await fetch(url, {
        headers: { Accept: 'image/webp' }, redirect: 'error',
        signal: AbortSignal.any([run.stop.signal, AbortSignal.timeout(8_000)]),
      });
      const contentType = response.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase();
      const contentLength = Number(response.headers.get('Content-Length'));
      if (!response.ok || contentType !== 'image/webp'
        || (Number.isFinite(contentLength) && contentLength > MAX_SPRITE_IMAGE_BYTES)) {
        return { message: '立繪圖片暫時無法載入。' };
      }
      const bytes = Buffer.from(await response.arrayBuffer());
      if (!bytes.length || bytes.length > MAX_SPRITE_IMAGE_BYTES) return { message: '立繪圖片大小不符合限制。' };
      const base64 = bytes.toString('base64');
      run.portraitBytes = { url, base64 };
      return { $binary: { mime: 'image/webp', base64 } };
    } catch {
      return { message: '立繪圖片暫時無法載入。' };
    }
  }
}


