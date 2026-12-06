import { record, type ObjectData } from './town.ts';

// `build` is still requested by the Town outside-turn contract. Keep accepting
// it even when the current island version does not issue build turns.
export const KINDS = ['agency', 'game', 'visit', 'activity', 'build', 'jingyu'] as const;
export type Turn = {
  id: string;
  kind: typeof KINDS[number];
  deadline: number;
  packet: ObjectData;
  reply: ObjectData;
  max: number;
};

export function parseTurn(value: unknown): Turn | undefined {
  if (!record(value) || typeof value.turn_id !== 'string' || !/^ot_[\w-]{1,128}$/.test(value.turn_id)
    || typeof value.deadline !== 'number' || !Number.isFinite(value.deadline)
    || !KINDS.includes(value.kind as Turn['kind']) || !record(value.packet)
    || !Array.isArray(value.packet.messages) || !record(value.packet.reply)) return;
  const reply = value.packet.reply;
  if (reply.format !== 'json' && reply.format !== 'text') return;
  if (typeof reply.max_chars !== 'number' || !Number.isInteger(reply.max_chars) || reply.max_chars < 1) return;
  const kind = value.kind as Turn['kind'];
  return {
    id: value.turn_id, kind, deadline: value.deadline * 1000, packet: value.packet, reply,
    max: Math.min(reply.max_chars, kind === 'agency' ? 24_000 : 8_000),
  };
}

export type Proposal = { kind: 'world'; world: ObjectData }
  | { kind: 'goto'; goto: ObjectData }
  | { kind: 'agency'; answer: ObjectData };
export type Decision = { answer: string; fields?: ObjectData; proposal?: Proposal; notice?: string } | { error: string };

export function isIslandScheduleTurn(turn: Turn): boolean {
  const { isle } = turn.packet;
  return turn.kind === 'agency' && record(isle) && record(isle.ask)
    && (isle.ask.type === 'plan' || isle.ask.type === 'wake');
}

export function shopProgramLimits(turn: Turn): { code: number; total: number } | undefined {
  const code = turn.reply.code_max_chars;
  if (turn.kind === 'agency' && typeof code === 'number' && Number.isSafeInteger(code) && code > 0) {
    return { code, total: Math.max(24_000, code) };
  }
}

function islandProgramLength(value: ObjectData): number {
  if (!record(value.world)) return 0;
  const pending: object[] = [value.world];
  let longest = 0;
  while (pending.length) {
    for (const [key, item] of Object.entries(pending.pop()!)) {
      if (typeof item === 'string' && (key === 'code' || key === 'rules')) longest = Math.max(longest, [...item].length);
      else if (item && typeof item === 'object') pending.push(item);
    }
  }
  return longest;
}

export function doorGameRun(turn: Turn, optionsTruncated: boolean): string | undefined {
  if (turn.kind !== 'agency' || !Array.isArray(turn.packet.messages)) return;
  for (const message of turn.packet.messages) {
    if (!record(message) || message.role !== 'user' || typeof message.content !== 'string') continue;
    for (const line of message.content.split(/\r?\n/u)) {
      if (!line.includes('"等你回"')) continue;
      let material: unknown;
      try { material = JSON.parse(line); } catch { continue; }
      if (!record(material)) continue;
      const town = record(material['主题镇']) ? material['主题镇'] : material;
      const pending = town['等你回'];
      if (!Array.isArray(pending)) continue;
      for (const item of pending) {
        if (typeof item !== 'string') continue;
        const snapshot = /^[轮輪]到你\s*[:：]\s*(?:第\s*\d+\s*[轮輪]\s*)?(\{[^\r\n]*)/u.exec(item)?.[1];
        if (!snapshot) continue;
        try {
          const details: unknown = JSON.parse(snapshot);
          if (record(details) && details.status === 'live' && typeof details.run === 'string' && /^G[\da-f]+$/iu.test(details.run)) {
            return details.run;
          }
        } catch {
          // 「等你回」 can stop in the middle of the snapshot, before status.
          const run = /[{,]\s*"run"\s*:\s*"(G[\da-f]+)"/iu.exec(snapshot)?.[1];
          const status = /[{,]\s*"status"\s*:\s*"([^"\r\n]+)"/u.exec(snapshot)?.[1];
          if (run && (status === 'live' || (status === undefined && optionsTruncated))) return run;
        }
      }
    }
  }
}

function hintedAnswerFields(turn: Turn): Set<string> {
  const hint = typeof turn.reply.hint === 'string' ? turn.reply.hint : '';
  const fields = new Set<string>();
  const patterns = [
    /["'`]([A-Za-z_][A-Za-z0-9_-]{0,63})["'`]\s*:/gu,
    /(?:^|[{,])\s*([A-Za-z_][A-Za-z0-9_-]{0,63})\s*:/gmu,
  ];
  for (const pattern of patterns) {
    for (const match of hint.matchAll(pattern)) fields.add(match[1]);
  }
  return fields;
}

function gameChoiceError(packet: ObjectData, answer: ObjectData): string | undefined {
  // Only use the current turn's structured choices. Other games can use
  // different formats, and an island snapshot can belong to another step.
  if (typeof answer.choice !== 'string' || !Array.isArray(packet.choices) || !packet.choices.length) return;
  const choices: { id: string; label?: string }[] = [];
  for (const value of packet.choices) {
    if (!record(value) || typeof value.id !== 'string' || !value.id.trim()) return;
    const label = value.text ?? value.label;
    choices.push({ id: value.id, label: typeof label === 'string' ? label : undefined });
  }
  if (choices.some(({ id }) => id === answer.choice)) return;
  const available = choices.map(({ id, label }) => label ? `${id}（${label}）` : id).join('、');
  return `未交卷：choice 不在本步的选项 ID 里。请按 hint 使用本步列出的 ID：${available.slice(0, 600)}`;
}

/**
 * Treat the Town turn as the native contract. The extension only checks that
 * the transport payload is usable JSON; action and field validation belongs to
 * the Town endpoint, whose response is returned to the model.
 */
export function validateAnswer(turn: Turn, raw: string, autoWakeMinutes?: number | null, suppliedFields?: ObjectData): Decision {
  const length = [...raw].length;
  const limits = shopProgramLimits(turn);
  if (!raw.trim() || (length > turn.max && !limits)) return { error: '答案超长或没有内容。' };
  if (turn.reply.format === 'text') {
    if (length > turn.max) return { error: '答案超长或没有内容。' };
    return { answer: raw, ...(suppliedFields && Object.keys(suppliedFields).length ? { fields: suppliedFields } : {}) };
  }

  let value: unknown;
  try { value = JSON.parse(raw); } catch { return { error: '请提交有效的 JSON。' }; }
  if (!record(value)) return { error: '需要 JSON 对象。' };

  // Agency fields, including native world.do operations and optional actions,
  // are sent exactly as the model chose them. Town validates and executes them.
  if (turn.kind === 'agency') {
    const answer = { ...value };
    if (autoWakeMinutes !== null && autoWakeMinutes !== undefined && !isIslandScheduleTurn(turn)) {
      answer.next_wake = Math.max(5, Math.min(480, Math.round(autoWakeMinutes)));
    }
    const payload = JSON.stringify(answer);
    const programLength = limits ? islandProgramLength(answer) : 0;
    if (limits && programLength) {
      if (programLength > limits.code) return { error: `程序太长了：现在 ${programLength} 字，最多 ${limits.code} 字。` };
      const total = [...payload].length;
      if (total > limits.total) return { error: `回答太长了：现在 ${total} 字，最多 ${limits.total} 字。` };
    } else if (length > turn.max) return { error: '答案超长或没有内容。' };
    return {
      answer: payload,
      ...(suppliedFields && Object.keys(suppliedFields).length ? { fields: suppliedFields } : {}),
    };
  }

  // Jingyu's native endpoint expects `answer` itself to be an object. Its
  // `jy`, `phone`, and `note` fields belong inside that object, unlike the
  // sibling free fields supported by game, visit, and activity turns.
  if (turn.kind === 'jingyu') return { answer: JSON.stringify(value) };

  // For non-agency turns Town recognizes these as sibling fields. If say/note
  // are part of the engine's own hint schema, leave them inside answer.
  const answer = { ...value };
  const fields: ObjectData = { ...(suppliedFields ?? {}) };
  const engineFields = hintedAnswerFields(turn);
  if (turn.kind === 'game' && engineFields.has('choice')) {
    const error = gameChoiceError(turn.packet, answer);
    if (error) return { error };
  }
  for (const key of ['say', 'note', 'want']) {
    if (!Object.prototype.hasOwnProperty.call(answer, key)) continue;
    if ((key === 'say' || key === 'note') && engineFields.has(key)) {
      delete fields[key];
      continue;
    }
    fields[key] = answer[key];
    delete answer[key];
  }
  return {
    answer: JSON.stringify(answer),
    ...(Object.keys(fields).length ? { fields } : {}),
  };
}
