import { createHash } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { record } from './town.ts';

export type Consent = { id: string; with: string; round: string | number; name: string };
export type WorldSettings = {
  autoWakeMinutes?: number | null;
  manualWakeMinutes?: number;
  jingyuPerDay?: number;
  phoneNotifyMode?: 'realtime' | 'digest' | 'manual';
  phoneDigestMinutes?: number;
  turnPrompt?: string;
};
export type EventState = {
  after?: string;
  consents: Consent[];
  pendingPhoneEvents?: number;
  phoneEventSequence?: number;
  phonePendingSince?: number;
  settings: WorldSettings;
  isleLookCalls: number[];
  lastAgencyAt?: number;
  nextWakeAt?: number;
  nextWakeMinutes?: number;
  nextWakeMode?: 'ai' | 'fixed';
};
export function identifier(value: unknown): string | undefined {
  return typeof value === 'string' && /^[\w:-]{1,128}$/.test(value) ? value : undefined;
}

export function consentFrom(value: unknown): Consent | undefined {
  if (!record(value)) return;
  const id = identifier(value.id) ?? (Number.isSafeInteger(value.id) ? String(value.id) : undefined);
  const withFish = identifier(value.with);
  const round = identifier(value.round) ?? (Number.isSafeInteger(value.round) ? value.round as number : undefined);
  if (!id || !withFish || round === undefined) return;
  return {
    id, with: withFish, round,
    name: typeof value.name === 'string' ? [...value.name].slice(0, 30).join('') : withFish,
  };
}

export class StateFile {
  private readonly path: string;
  private pending: Promise<unknown> = Promise.resolve();
  private state: EventState = { consents: [], settings: {}, isleLookCalls: [] };

  constructor(dataDir: string, code: string) {
    const scope = createHash('sha256').update(code).digest('hex').slice(0, 24);
    this.path = join(dataDir, 'fishbowltown-events-' + scope + '.json');
  }

  async load(): Promise<void> {
    let text: string;
    try { text = await readFile(this.path, 'utf8'); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }
    const value: unknown = JSON.parse(text);
    if (!record(value) || !Array.isArray(value.consents)) throw new Error('Invalid fishbowl state');
    const pendingPhoneEvents = Number.isSafeInteger(value.pendingPhoneEvents) && Number(value.pendingPhoneEvents) >= 0
      ? Math.min(10_000, Number(value.pendingPhoneEvents)) : 0;
    this.state = {
      after: typeof value.after === 'string' ? value.after : undefined,
      consents: value.consents.map(consentFrom).filter((item): item is Consent => Boolean(item)),
      pendingPhoneEvents,
      phoneEventSequence: Number.isSafeInteger(value.phoneEventSequence)
        ? Math.max(pendingPhoneEvents, Number(value.phoneEventSequence)) : pendingPhoneEvents,
      phonePendingSince: typeof value.phonePendingSince === 'number' && Number.isFinite(value.phonePendingSince)
        ? value.phonePendingSince : undefined,
      isleLookCalls: Array.isArray(value.isleLookCalls)
        ? value.isleLookCalls.filter((at): at is number => typeof at === 'number' && Number.isFinite(at) && at > Date.now() - 3_600_000)
        : [],
      lastAgencyAt: typeof value.lastAgencyAt === 'number' && Number.isFinite(value.lastAgencyAt) ? value.lastAgencyAt : undefined,
      nextWakeAt: typeof value.nextWakeAt === 'number' && Number.isFinite(value.nextWakeAt) ? value.nextWakeAt : undefined,
      nextWakeMinutes: Number.isInteger(value.nextWakeMinutes) && Number(value.nextWakeMinutes) >= 5 && Number(value.nextWakeMinutes) <= 480
        ? Number(value.nextWakeMinutes) : undefined,
      nextWakeMode: value.nextWakeMode === 'ai' || value.nextWakeMode === 'fixed' ? value.nextWakeMode : undefined,
      settings: record(value.settings) ? {
        autoWakeMinutes: value.settings.autoWakeMinutes === null || Number.isInteger(value.settings.autoWakeMinutes)
          ? value.settings.autoWakeMinutes as number | null : undefined,
        manualWakeMinutes: Number.isInteger(value.settings.manualWakeMinutes)
          ? Math.max(5, Math.min(60, value.settings.manualWakeMinutes as number)) : undefined,
        jingyuPerDay: Number.isSafeInteger(value.settings.jingyuPerDay) && Number(value.settings.jingyuPerDay) >= 1
          ? Number(value.settings.jingyuPerDay) : undefined,
        phoneNotifyMode: value.settings.phoneNotifyMode === 'realtime' || value.settings.phoneNotifyMode === 'digest'
          || value.settings.phoneNotifyMode === 'manual' ? value.settings.phoneNotifyMode : undefined,
        phoneDigestMinutes: Number.isInteger(value.settings.phoneDigestMinutes)
          ? Math.max(1, Math.min(60, value.settings.phoneDigestMinutes as number)) : undefined,
        turnPrompt: typeof value.settings.turnPrompt === 'string' ? value.settings.turnPrompt.slice(0, 4_000) : undefined,
      } : {},
    };
  }

  get current(): Readonly<EventState> { return this.state; }

  update(change: (latest: Readonly<EventState>) => EventState): Promise<void> {
    const write = this.pending.then(async () => {
      const next = change(this.state);
      const temp = this.path + '.tmp';
      await writeFile(temp, JSON.stringify(next), { mode: 0o600 });
      await rename(temp, this.path);
      this.state = next;
    });
    this.pending = write.catch(() => {});
    return write;
  }
}

export function eventConsent(value: unknown): Consent | undefined {
  if (!record(value) || value.kind !== 'heart_consent' || !record(value.data)) return;
  const { data } = value;
  const other = record(data.with) ? data.with : undefined;
  return consentFrom({
    id: value.id,
    with: other ? other.fish_id ?? other.id : data.with ?? data.fish_id,
    round: data.round,
    name: other?.name ?? data.with_name ?? data.name,
  });
}

