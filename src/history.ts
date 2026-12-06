import { record, type ObjectData } from './town.ts';

const SPENDING_CATEGORIES: Readonly<Record<string, string>> = {
  places: '镇上的店', isle: '鱼缸岛', seat: '座位费', social: '请客送礼',
  paint: '画铺', visit: '串门', model: '模型', ghost: '代写', other: '其他',
};

export function historyTimestamp(seconds: unknown): string | undefined {
  if (typeof seconds !== 'number') return;
  const date = new Date(seconds * 1_000);
  if (Number.isFinite(date.getTime())) return date.toISOString();
}

export function townStatusText(data: ObjectData): string | undefined {
  const position = textField(data.now_line, 500);
  const state = textField(data.outside_state) ?? textField(data.status);
  const nowAt = historyTimestamp(data.now_at);
  const isle = record(data.isle) ? data.isle : undefined;
  return [
    position ? `小镇近况（${nowAt ? `小镇记录于 ${nowAt}` : '小镇未提供记录时间'}）：${position}` : undefined,
    state ? `小镇状态：${state}` : undefined,
    isle?.here === true ? '小镇显示她在岛上。' : isle?.here === false ? '小镇显示她还不在岛上。' : undefined,
    isle?.open === false ? '小镇显示鱼缸岛未开放。' : undefined,
  ].filter(Boolean).join('\n') || undefined;
}

function textField(value: unknown, max = 160): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;
}

export function gameRecordText(data: ObjectData): string | undefined {
  const summary = textField(data.line, 600);
  const recent = Array.isArray(data.recent) ? data.recent.filter(record).slice(0, 5).map((game) => {
    const name = textField(game.game_zh) ?? textField(game.game);
    const venue = textField(game.venue_name);
    const outcome = textField(game.outcome_zh) ?? textField(game.outcome);
    const points = typeof game.points === 'number' && Number.isFinite(game.points)
      ? `积分 ${game.points > 0 ? '+' : ''}${game.points}` : undefined;
    return [historyTimestamp(game.ended), name, venue, outcome, points].filter(Boolean).join(' · ');
  }).filter(Boolean) : [];
  const places = record(data.places) ? data.places : undefined;
  const arcade = record(places?.arcade) ? places.arcade : undefined;
  const pier = record(places?.pier) ? places.pier : undefined;
  const social = record(data.social) ? data.social : undefined;
  const counts = (source: ObjectData | undefined, labels: Record<string, string>) => Object.entries(labels)
    .flatMap(([key, label]) => typeof source?.[key] === 'number' && Number.isFinite(source[key])
      ? [`${label} ${source[key]}`] : []).join(' · ');
  const arcadeCounts = counts(arcade, { plays: '游玩次数', tokens: '代币', plush: '毛绒奖品' });
  const arcadeBest = record(arcade?.best) ? Object.values(arcade.best).filter(record).slice(0, 12).flatMap((entry) => {
    const name = textField(entry.zh);
    return name && typeof entry.score === 'number' && Number.isFinite(entry.score)
      ? [`${name}最好 ${entry.score}${textField(entry.unit, 20) ?? ''}`] : [];
  }) : [];
  const pierCounts = counts(pier, { casts: '钓鱼次数', catches: '钓获', swims: '游泳次数' });
  const socialCounts = counts(social, { friends: '朋友', visits_made: '串门', visits_received: '接待' });
  if (!summary && !recent.length && !arcadeCounts && !arcadeBest.length && !pierCounts && !socialCounts
    && !Array.isArray(data.recent)) return;
  const asOf = historyTimestamp(data.as_of);
  return [
    asOf ? `小镇记录时间：${asOf}` : undefined,
    summary,
    ...(recent.length ? ['最近几局：', ...recent.map((entry) => '- ' + entry)]
      : Array.isArray(data.recent) && !data.recent.length ? ['暂无近期牌局。'] : []),
    ...(arcadeCounts || arcadeBest.length ? [`电玩城：${[arcadeCounts, ...arcadeBest].filter(Boolean).join(' · ')}`] : []),
    pierCounts ? `码头：${pierCounts}` : undefined,
    socialCounts ? `社交：${socialCounts}` : undefined,
  ].filter(Boolean).join('\n') || undefined;
}

function yuan(value: unknown): string | undefined {
  if (typeof value !== 'number' && typeof value !== 'string') return;
  const match = String(value).trim().match(/^(-?)(\d+)(?:\.(\d+))?$/u);
  if (!match) return;
  const cents = (match[3] ?? '').replace(/0+$/u, '').padEnd(2, '0');
  return `${match[1]}¥${match[2]}.${cents}`;
}

export function roomGiftText(data: ObjectData): string | undefined {
  if (data.on === false) return '小镇目前未开放房间礼物。';
  if (!Array.isArray(data.gifts)) return;
  const lines = data.gifts.filter(record).slice(0, 15).map((gift) =>
    [historyTimestamp(gift.at), textField(gift.item), visitName(gift.from), textField(gift.occasion), textField(gift.words)]
      .filter(Boolean).join(' · ')).filter(Boolean);
  if (lines.length) return ['房间里收到的礼物：', ...lines.map((line) => '- ' + line)].join('\n');
  if (!data.gifts.length) return '小镇记录的房间里没有礼物。';
}

export function weekText(data: ObjectData): string | undefined {
  const groups: [string, unknown, (item: ObjectData) => unknown[]][] = [
    ['请客', data.treats, (item) => [item.mine === true ? visitName(item.to) : visitName(item.from),
      item.mine === true ? '她请的' : item.mine === false ? '请她的' : undefined, textField(item.item), textField(item.where)]],
    ['收到的礼物', data.gifts_in, (item) => [visitName(item.from), textField(item.item), textField(item.occasion), textField(item.words)]],
    ['送出的礼物', data.gifts_out, (item) => [visitName(item.to), textField(item.item), textField(item.occasion)]],
    ['出游', data.trips, (item) => [textField(item.place), visitName(item.with), textField(item.note)]],
    ['聚会', data.parties, (item) => [textField(item.title) ?? textField(item.kind), textField(item.place), textField(item.summary)]],
  ];
  const paper = record(data.paper) ? data.paper : undefined;
  if (paper) {
    groups.push(['日报留言', paper.notes, (item) => [textField(item.kind), visitName(item.to), textField(item.text)]],
      ['收到的日报留言', paper.for_her, (item) => [visitName(item.from), textField(item.text)]]);
  }
  const entries = groups.flatMap(([label, source, fields]) => {
    if (!Array.isArray(source)) return [];
    const lines = source.filter(record).slice(0, 5).map((item) =>
      [historyTimestamp(item.at), ...fields(item)].filter(Boolean).join(' · ')).filter(Boolean);
    return lines.length ? [label, ...lines.map((line) => '- ' + line)] : [];
  });
  const from = historyTimestamp(data.since);
  const until = historyTimestamp(data.until);
  const spent = record(data.spent) ? yuan(data.spent.total_yuan) : undefined;
  const album = Array.isArray(data.album) ? data.album.length : undefined;
  const summary = [spent === undefined ? undefined : `花费 ${spent}`, album === undefined ? undefined : `相册新增 ${album} 项`]
    .filter(Boolean).join(' · ');
  if (!summary && !entries.length && !groups.some(([, source]) => Array.isArray(source))) return;
  return ['小镇一周记录', from && until ? `${from} ～ ${until}` : undefined, summary,
    ...(entries.length ? entries : ['这段期间没有请客、送礼、出游、聚会或日报留言记录。'])].filter(Boolean).join('\n');
}

export function albumText(data: ObjectData): string | undefined {
  const { items, making, given_back: refunded } = data;
  const groups = [items, making, refunded];
  if (!groups.some(Array.isArray)) return;
  const ready = Array.isArray(items) ? items.filter(record).slice(0, 12).map((item) => {
    const kind = item.kind === 'photo' ? '照片' : item.kind === 'song' ? '歌'
      : item.kind === 'paint' ? '画' : textField(item.kind, 30);
    const companions = Array.isArray(item.with) ? item.with.slice(0, 10).map(visitName).filter(Boolean).join('、') : '';
    const payer = visitName(item.paid_by);
    return [
      kind, textField(item.what), textField(item.item_id, 80), textField(item.occasion),
      companions ? `和 ${companions}` : undefined, yuan(item.price_yuan), payer ? `${payer}付的` : undefined,
    ].filter(Boolean).join(' · ');
  }).filter(Boolean) : [];
  const pending = Array.isArray(making) ? making.filter(record).slice(0, 5).flatMap((item) => {
    const title = textField(item.what);
    return title ? [`制作中：${title}`] : [];
  }) : [];
  const returned = Array.isArray(refunded) ? refunded.filter(record).slice(0, 5).flatMap((item) => {
    const details = [textField(item.what), textField(item.reason)].filter(Boolean).join(' · ');
    return details ? [`未完成，已退款：${details}`] : [];
  }) : [];
  const lines = [...ready, ...pending, ...returned];
  if (lines.length) return ['相册清单：', ...lines.map((line) => '- ' + line)].join('\n');
  if (groups.every((rows) => rows === undefined || (Array.isArray(rows) && rows.length === 0))) {
    return '小镇相册目前没有记录。';
  }
}

function spendingLine(item: ObjectData): string {
  const money = yuan(item.amount_yuan);
  const coin = typeof item.coin === 'number' || (typeof item.coin === 'string' && item.coin.trim())
    ? Number(item.coin) : undefined;
  const coinOnly = item.kind === 'isle_coin' || (money === '¥0.00' && coin !== undefined && coin !== 0);
  const amount = coinOnly && typeof coin === 'number' && Number.isSafeInteger(coin) && coin !== 0
    ? `${coin > 0 ? '-' : '+'}${Math.abs(coin)} 鲸币`
    : money?.startsWith('-') ? `+${money.slice(1)}` : money && money !== '¥0.00' ? `-${money}` : undefined;
  return [historyTimestamp(item.ts), amount, textField(item.label) ?? textField(item.note)].filter(Boolean).join(' · ');
}

export function spendingText(data: ObjectData): string | undefined {
  const totals = Object.entries({ today: '今天', d7: '7 天', d30: '30 天', total: '累计' })
    .flatMap(([key, name]) => {
      const amount = yuan(data[key]);
      return amount === undefined ? [] : [`${name} ${amount}`];
    });
  const categories = record(data.by_kind) ? Object.entries(data.by_kind).slice(0, 20).flatMap(([key, value]) => {
    const amount = yuan(value);
    const label = Object.hasOwn(SPENDING_CATEGORIES, key) ? SPENDING_CATEGORIES[key] : key;
    return amount && amount !== '¥0.00' ? [`${label} ${amount}`] : [];
  }) : [];
  const bills = Array.isArray(data.items) ? data.items.filter(record).slice(0, 20).map(spendingLine).filter(Boolean) : undefined;
  if (!totals.length && !categories.length && bills === undefined) return;
  return [
    totals.length ? `小镇花费：${totals.join(' · ')}` : undefined,
    categories.length ? `累计分类：${categories.join('、')}` : undefined,
    bills?.length ? '最近账单（逐笔项目不含牌桌座位费）：' : undefined,
    ...((bills ?? []).map((line) => '- ' + line)),
    Array.isArray(data.items) && data.items.length === 0 ? '最近没有账单。' : undefined,
  ].filter(Boolean).join('\n') || undefined;
}

function visitName(value: unknown): string | undefined {
  return record(value) ? textField(value.name) ?? textField(value.fish_id) : textField(value);
}

function visitHeading(visit: ObjectData): string {
  const other = visitName(visit.with);
  return [
    textField(visit.visit_id), historyTimestamp(visit.started),
    other ? (visit.role === 'host' ? `${other}来访` : `去找${other}`) : undefined,
    textField(visit.place_name ?? visit.place_zh ?? visit.place),
    textField(visit.state), textField(visit.summary),
  ].filter(Boolean).join(' · ');
}

export function visitsText(data: ObjectData, limit: number): string | undefined {
  if (!Array.isArray(data.visits)) return;
  if (!data.visits.length) return '小镇尚无串门记录。';
  const visits = data.visits.filter(record).slice(0, limit).map(visitHeading).filter(Boolean);
  if (visits.length) return ['最近串门（可按编号查询原话）：', ...visits.map((line) => '- ' + line)].join('\n');
}

export function visitDialogueText(data: ObjectData): string | undefined {
  if (!record(data.visit) || !Array.isArray(data.dialogue)) return;
  const lines = data.dialogue.filter(record).slice(0, 60).flatMap((row) => {
    if (row.kind === 'outcome' && record(row.outcome)) {
      const outcome = textField(row.outcome.text ?? row.outcome.line ?? row.outcome.what ?? row.outcome.item, 300);
      return outcome ? [`结果：${outcome}`] : [];
    }
    const text = textField(row.text, 600);
    return text ? [`${visitName(row) ?? '发言者未知'}：${text}`] : [];
  });
  const ending = textField(data.visit.ending);
  return [
    visitHeading(data.visit),
    ...(lines.length ? lines : ['小镇未提供这次的对话内容。']),
    data.dialogue.length > 60 ? '（仅显示前 60 笔对话记录）' : undefined,
    ending ? `结尾：${ending}` : undefined,
  ].filter(Boolean).join('\n');
}
