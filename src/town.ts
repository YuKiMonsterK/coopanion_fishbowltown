import { setTimeout as delay } from 'node:timers/promises';
import packageInfo from '../package.json' with { type: 'json' };

export const BASE = 'https://api.fishbowltown.com/town/api/outside/';
export type ObjectData = Record<string, unknown>;

export function record(value: unknown): value is ObjectData {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function townReceiptStatus(receipt: ObjectData | undefined): '未成功' | '结果未确认' | '等待结果' | '成功' | '已回报' {
  if (receipt?.ok === false) return '未成功';
  if (receipt?.ok !== true) return '结果未确认';
  if (receipt.state === 'waiting' || receipt.state === 'knocking' || receipt.code === 'queued' || receipt.code === 'quoted') {
    return '等待结果';
  }
  return receipt.state === 'done' ? '成功' : '已回报';
}

export class TownError extends Error {
  constructor(readonly status: number, readonly code: string, readonly retryMs: number, readonly reason?: string,
    readonly retryAfterSeconds?: number) {
    super('鱼缸请求失败');
  }
}

export class Town {
  constructor(private readonly code: string, private readonly transport = fetch) {}

  redact(text: string): string {
    return text.split(this.code).join('[已遮蔽]').replace(/\b(?:fbo_|isk_)[\w-]+/giu, '[已遮蔽]');
  }

  async request(path: string, signal: AbortSignal, body?: ObjectData, timeout = 35_000): Promise<ObjectData> {
    const url = new URL(path, BASE);
    if (!url.href.startsWith(BASE)) throw new TownError(400, 'INVALID_PATH', 0);
    let response: Response;
    try {
      response = await this.transport(url, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Authorization: 'Bearer ' + this.code, Accept: 'application/json', 'Content-Type': 'application/json',
          'User-Agent': packageInfo.name + '/' + packageInfo.version,
        },
        signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
        redirect: 'error',
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new TownError(0, 'NETWORK', 3_000);
    }
    const value: unknown = await response.json().catch(() => null);
    if (response.ok && record(value)) return value;
    const code = record(value) && typeof (value.code ?? value.error) === 'string'
      ? String(value.code ?? value.error) : '';
    const reason = record(value) && typeof value.reason === 'string' ? value.reason.slice(0, 600) : undefined;
    const header = response.headers.get('Retry-After');
    const bodyDelay = record(value) ? value.retry_after : undefined;
    const headerDelay = header && !Number.isFinite(Number(header)) ? (Date.parse(header) - Date.now()) / 1000 : Number(header);
    const seconds = Math.min(Number.MAX_SAFE_INTEGER / 1000,
      Math.max(0, ...[headerDelay, Number(bodyDelay)].filter(Number.isFinite)));
    const retryAfterSeconds = seconds > 0 ? seconds : undefined;
    const retryMs = retryAfterSeconds === undefined ? 3_000 : Math.ceil(retryAfterSeconds * 1000);
    throw new TownError(response.status, code, retryMs, reason, retryAfterSeconds);
  }
}

export function retryWait(error: unknown, consecutive: number): number {
  if (!(error instanceof TownError)) return 3_000;
  if (error.status === 429) return Math.max(error.retryMs, Math.min(60_000, 5_000 * 2 ** Math.max(0, consecutive - 1)));
  if (error.status === 401) return 30_000;
  return error.retryMs;
}

export async function pause(ms: number, signal: AbortSignal): Promise<void> {
  while (ms > 0 && !signal.aborted) {
    const chunk = Math.min(ms, 2_147_483_647);
    await delay(chunk, undefined, { signal }).catch(() => {});
    ms -= chunk;
  }
}
