const KIND_NAMES = { agency: '自主決定', game: '牌桌', visit: '串門', activity: '活動', jingyu: '鯨遇' };
const ACTION_NAMES = {
  signup: '報名遊戲', buy: '購買', sell: '出售', plant: '種植', sow: '播種', seed: '購買種子',
  harvest: '收成', farm: '農作', open: '開啟店鋪', shop: '店鋪操作', open_shop: '開店',
  stock: '補貨', restock: '補貨', price: '設定價格', list: '上架商品', unlist: '下架商品',
  claim: '圈地', land: '土地操作', lot: '地塊操作', bid: '出價', rent: '租地', lease: '承租',
  takeover: '接手地塊', fx_buy: '兌換鯨幣', fx_sell: '兌回帳戶餘額', fx_cancel: '取消兌換',
  visit: '島上串門', meet: '島上見面', table: '加入牌桌', arcade: '遊樂場操作', make: '島上製作／農作',
  sprite_set: '申請繪製整套立繪', sprite_tall: '調整立繪身高', sprite_wear: '更換立繪服裝',
  walk: '前往島上地點', look: '查看島上資訊', act: '在店內進行活動', live: '安排島上住所',
  door: '參加店內遊戲', craft_start: '開始製作物品', build: '提出建築構想', sign_up: '報名島上活動',
};
const PARAM_NAMES = {
  do: '操作', spot: '店鋪編號', good: '物品', n: '數量', quantity: '數量', item: '物品',
  yuan: '金額（元）', coin: '鯨幣', amount: '金額', lot: '地塊', lot_id: '地塊編號',
  target: '對象', fish_id: '魚號', game: '遊戲', venue_id: '桌位編號', activity_id: '活動編號',
  activity: '活動', run_id: '農作編號', item_id: '物品編號', place: '地點', intent: '串門原因',
  price: '價格', bid: '出價', currency: '幣種', machine: '機台', tries: '次數', prize: '獎品', to: '對象', name: '名稱',
};
const GAME_NAMES = { ddz: '斗地主', mahjong: '麻將', werewolf: '狼人殺' };

export default {
  panels: {
    overview: { mount(ctx) { mountPanel(ctx, 'overview'); } },
    settings: { mount(ctx) { mountPanel(ctx, 'settings'); } },
    isle: { mount(ctx) { mountPanel(ctx, 'isle'); } },
  },
};

function mountPanel(ctx, page) {
        const style = document.createElement('style');
        style.textContent = `
          .fb, .fb * { box-sizing: border-box; }
          .fb { --fb-ink:#153344; --fb-mute:#607986; --fb-blue:#167f91; --fb-line:#d8e7e8; --fb-pale:#f3f8f7; width:100%; max-width:100%; padding:clamp(14px, 2.7vw, 30px); color:var(--text, var(--fb-ink)); font:inherit; overflow-wrap:anywhere; background:linear-gradient(145deg, color-mix(in srgb, var(--fb-pale) 75%, transparent), transparent 60%); }
          .fb-shell { width:100%; max-width:1180px; margin:0 auto; }
          .fb header { display:flex; align-items:center; justify-content:space-between; gap:18px; flex-wrap:wrap; margin-bottom:18px; padding:2px 2px 17px; border-bottom:1px solid var(--fb-line); }
          .fb h1 { font-size:1.45rem; letter-spacing:.01em; margin:0; }
          .fb h2 { font-size:1rem; margin:0 0 12px; }
          .fb h3 { font-size:.98rem; margin:0 0 8px; }
          .fb p { margin:6px 0; line-height:1.55; }
          .fb-subtitle { margin-top:4px !important; }
          .fb-nav, .fb-actions { display:flex; flex-wrap:wrap; gap:8px; }
          .fb button, .fb select, .fb input, .fb textarea { font:inherit; color:inherit; }
          .fb button { cursor:pointer; padding:8px 13px; border-radius:9px; border:1px solid var(--fb-line); background:var(--surface, #fff); transition:transform .15s ease, box-shadow .15s ease; }
          .fb button:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 4px 12px rgba(21,51,68,.1); }
          .fb header button { border-color:var(--fb-blue); background:var(--fb-blue); color:#fff; font-weight:650; }
          .fb button:disabled { cursor:not-allowed; opacity:.55; }
          .fb button[aria-current="page"] { border-color:var(--accent, #4778c8); box-shadow:inset 0 0 0 1px var(--accent, #4778c8); }
          .fb-grid { display:grid; grid-template-columns:repeat(12,minmax(0,1fr)); gap:14px; align-items:stretch; }
          .fb-grid > .fb-card { grid-column:span 3; }
          .fb-grid > .fb-card.fb-wide { grid-column:1 / -1; }
          .fb-card { min-width:0; border:1px solid var(--fb-line); border-radius:16px; padding:17px; background:var(--surface, #fff); box-shadow:0 6px 22px rgba(21,51,68,.055); }
          .fb-card > h2 { display:flex; align-items:center; gap:9px; color:var(--fb-ink); }
          .fb-access { grid-column:span 12 !important; }
          .fb-access input { font-family:ui-monospace, SFMono-Regular, Consolas, monospace; letter-spacing:.025em; }
          .fb-help-details { margin-top:9px; border-top:1px solid var(--border, #bbb); padding-top:8px; }
          .fb-help-details summary { color:var(--accent, #4778c8); }
          .fb-help-details p { margin-top:9px; }
          .fb-feature { grid-column:span 6 !important; }
          .fb-connection-card { grid-column:span 4 !important; }
          .fb-isle-card { grid-column:span 8 !important; }
          .fb-isle-data { grid-column:1 / -1 !important; }
          .fb-isle-status { font-size:1.05rem; font-weight:650; color:var(--fb-ink); }
          .fb-isle-list { list-style:none; margin:16px 0 0; padding:0; display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr)); gap:10px; }
          .fb-isle-list li { min-width:0; padding:12px 14px; border:1px solid var(--fb-line); border-radius:12px; background:var(--fb-pale); line-height:1.55; }
          .fb-metric { grid-column:span 3 !important; }
          .fb-metric p:first-of-type { font-size:1.45rem; line-height:1.2; font-weight:700; letter-spacing:-.02em; color:var(--fb-ink); margin-top:13px; }
          .fb-pending-card { grid-column:1 / -1 !important; border-width:1px; }
          .fb-pending-card[data-state='clear'] { background:linear-gradient(115deg,#edf8f0,#f9fcfa); border-color:#c5e3ce; }
          .fb-pending-card[data-state='pending'] { background:linear-gradient(115deg,#fff6e8,#fffdfa); border-color:#f0d29a; }
          .fb-pending-card[data-state='checking'] { background:#f4f7f8; border-color:#d8e1e3; }
          .fb-pending-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
          .fb-pending-title { display:flex; align-items:center; gap:10px; }
          .fb-lamp { width:12px; height:12px; display:inline-block; flex:0 0 12px; border-radius:50%; background:#21a45d; box-shadow:0 0 0 4px rgba(33,164,93,.13); }
          .fb-pending-card[data-state='pending'] .fb-lamp { background:#dc8a13; box-shadow:0 0 0 4px rgba(220,138,19,.15); }
          .fb-pending-card[data-state='checking'] .fb-lamp { background:#82949a; box-shadow:0 0 0 4px rgba(130,148,154,.14); }
          .fb-pending-count { font-size:.84rem; font-weight:650; border-radius:999px; padding:5px 10px; color:#247144; background:#dcf1e2; }
          .fb-pending-card[data-state='pending'] .fb-pending-count { color:#885407; background:#fbe8c3; }
          .fb-pending-card[data-state='checking'] .fb-pending-count { color:#5a6d74; background:#e5ecee; }
          .fb-pending-empty { margin:13px 0 2px !important; padding:12px 14px; border-radius:10px; color:#286746; background:rgba(255,255,255,.68); }
          .fb-pending-list { grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr)); margin-top:12px; }
          .fb-pending-list > .fb-card { box-shadow:none; background:rgba(255,255,255,.76); }
          .fb-recent-entry { display:grid; grid-template-columns:minmax(120px, 190px) minmax(0,1fr); align-items:center; gap:14px; }
          .fb-recent-entry h3 { margin:0; }
          .fb-recent-entry p { margin:0; }
          .fb-recent-action { color:var(--fb-ink); }
          .fb-recent-meta { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
          .fb-wide { grid-column:1 / -1; }
          .fb-muted { color:var(--fb-mute); opacity:1; font-size:.9em; }
          .fb-help { white-space:pre-line; }
          .fb-good { color:var(--success, #237044); }
          .fb-bad { color:var(--danger, #a62d2d); }
          .fb-connection { display:flex; align-items:center; gap:8px; font-weight:600; }
          .fb-connection::before { content:''; width:9px; height:9px; flex:0 0 9px; border-radius:50%; background:currentColor; box-shadow:0 0 0 3px color-mix(in srgb, currentColor 14%, transparent); }
          .fb-status { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
          .fb-pill { border:1px solid var(--border, #bbb); border-radius:999px; padding:3px 9px; font-size:.85em; }
          .fb-list { display:grid; gap:10px; }
          .fb-op { display:grid; gap:8px; }
          .fb-params { display:grid; grid-template-columns:minmax(90px, auto) minmax(0,1fr); gap:4px 10px; margin:0; }
          .fb-params dt { opacity:.75; }
          .fb-params dd { margin:0; overflow-wrap:anywhere; }
          .fb pre { white-space:pre-wrap; overflow-wrap:anywhere; max-height:360px; overflow:auto; padding:10px; border-radius:8px; background:var(--background, rgba(127,127,127,.08)); font: .84em/1.45 ui-monospace, SFMono-Regular, Consolas, monospace; }
          .fb details summary { cursor:pointer; margin-top:5px; }
          .fb form { display:grid; gap:12px; }
          .fb label { display:grid; gap:6px; font-weight:600; }
          .fb input, .fb select, .fb textarea { width:100%; min-width:0; padding:8px; border:1px solid var(--border, #aaa); border-radius:8px; background:var(--surface, transparent); }
          .fb textarea { min-height:150px; resize:vertical; font-weight:400; }
          .fb-settings-fields { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:12px 18px; align-items:start; }
          .fb-setting-field { display:grid; gap:7px; min-width:0; }
          .fb-setting-field > .fb-muted { margin:0; }
          .fb-grid > .fb-card > form > button { justify-self:start; min-width:150px; }
          .fb .fb-line { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
          .fb-isle-content { display:grid; grid-template-columns:minmax(150px,240px) minmax(0,1fr); gap:clamp(18px,3vw,32px); align-items:center; }
          .fb-isle-portrait { min-height:240px; display:grid; place-items:center; overflow:hidden; border:1px solid var(--fb-line); border-radius:16px; background:radial-gradient(ellipse at 50% 35%,#fff 0,#f1f7f6 75%); }
          .fb-isle-portrait img { display:block; max-width:100%; width:auto; height:clamp(220px,38vw,380px); object-fit:contain; }
          .fb-isle-no-portrait { margin:0; padding:24px; text-align:center; color:var(--fb-mute); }
          .fb-isle-info { min-width:0; }
          .fb-isle-status { font-size:1.12rem; font-weight:650; line-height:1.65; }
          .fb-personal-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr)); gap:9px; margin-top:16px; }
          .fb-personal-item { min-width:0; padding:12px 14px; border:1px solid var(--fb-line); border-radius:12px; background:var(--fb-pale); }
          .fb-personal-item dt { color:var(--fb-mute); font-size:.83rem; margin-bottom:4px; }
          .fb-personal-item dd { margin:0; font-weight:600; overflow-wrap:anywhere; }
          .fb-phone-card { border-color:#c9e3e8; background:linear-gradient(120deg,#eff8fa,#fff); }
          .fb-phone-card[data-state='pending'] { border-color:#e6d49f; background:linear-gradient(120deg,#fff8e9,#fff); }
          .fb-phone-count { font-size:1.4rem; font-weight:700; margin:2px 0 6px !important; }
          @media (max-width:520px) { .fb-isle-content { grid-template-columns:minmax(0,1fr); } .fb-isle-portrait { min-height:180px; } .fb-isle-portrait img { height:min(70vw,300px); } }
          .fb [hidden] { display:none !important; }
          @media (max-width:760px) { .fb-grid > .fb-card, .fb-grid > .fb-card.fb-feature, .fb-grid > .fb-card.fb-connection-card, .fb-grid > .fb-card.fb-isle-card { grid-column:span 6 !important; } }
          @media (max-width:520px) { .fb { padding:10px; } .fb-grid { grid-template-columns:minmax(0,1fr); gap:10px; } .fb-grid > .fb-card, .fb-grid > .fb-card.fb-wide, .fb-grid > .fb-card.fb-feature, .fb-grid > .fb-card.fb-connection-card, .fb-grid > .fb-card.fb-isle-card, .fb-grid > .fb-card.fb-metric { grid-column:1 !important; } .fb-card { padding:14px; } .fb-params { grid-template-columns:1fr; gap:2px; } .fb-params dd { margin-bottom:5px; } .fb-recent-entry { grid-template-columns:1fr; gap:6px; } }
        `;
        const root = document.createElement('div');
        root.className = 'fb';
        const shell = document.createElement('div');
        shell.className = 'fb-shell';
        root.append(shell);

        const header = document.createElement('header');
        const title = document.createElement('div');
        const h1 = document.createElement('h1');
        h1.textContent = page === 'overview' ? '魚缸島總覽' : page === 'settings' ? '魚缸島設定' : '島上資料';
        const connection = document.createElement('p');
        connection.className = 'fb-muted fb-subtitle';
        connection.textContent = page === 'overview' ? '查看連線、待確認事項與帳務'
          : page === 'settings' ? '調整喚醒方式與回合偏好' : '整理她在魚缸島上的近況';
        title.append(h1, connection);
        const wake = document.createElement('button');
        wake.type = 'button';
        wake.textContent = '手動喚醒';
        header.append(title, wake);

        const feedback = document.createElement('p');
        feedback.setAttribute('role', 'status');

        const overviewPage = document.createElement('section');
        const overviewGrid = document.createElement('div');
        overviewGrid.className = 'fb-grid';
        const accessCard = card('接入碼');
        accessCard.classList.add('fb-access');
        const accessCode = document.createElement('input');
        accessCode.type = 'password';
        accessCode.autocomplete = 'off';
        accessCode.spellcheck = false;
        accessCode.maxLength = 256;
        accessCode.placeholder = '輸入 fbo_ 開頭的接入碼';
        accessCode.setAttribute('aria-label', '魚缸接入碼');
        const accessCodeStatus = document.createElement('p');
        accessCodeStatus.className = 'fb-muted';
        accessCodeStatus.setAttribute('role', 'status');
        accessCodeStatus.textContent = '尚未填入';
        const accessDetails = document.createElement('details');
        accessDetails.className = 'fb-help-details';
        const accessSummary = document.createElement('summary');
        accessSummary.textContent = '接入碼設定說明';
        const accessHelp = document.createElement('p');
        accessHelp.className = 'fb-muted fb-help';
        accessHelp.textContent = '貼上以 fbo_ 開頭的接入碼，欄位會以星號遮罩。離開欄位後自動保存；保存成功會清空欄位並顯示「已填入」，然後重新連線。接入碼不會顯示在提示詞或一般設定中。';
        accessDetails.append(accessSummary, accessHelp);
        accessCard.append(accessCode, accessCodeStatus, accessDetails);
        const statusCard = card('連線狀態');
        const statusText = document.createElement('p');
        statusText.className = 'fb-connection';
        const refreshed = document.createElement('p');
        refreshed.className = 'fb-muted';
        statusCard.append(statusText, refreshed);
        const idleCard = card('自主決定閒置時間');
        const idleText = document.createElement('p');
        const idleNote = document.createElement('p');
        idleNote.className = 'fb-muted';
        idleNote.textContent = '從最近一次自主決定回合成功交卷時計算。';
        idleCard.append(idleText, idleNote);
        const nextWakeCard = card('下次喚醒');
        const nextWakeText = document.createElement('p');
        nextWakeCard.append(nextWakeText);
        const balanceCard = card('餘額');
        balanceCard.classList.add('fb-feature');
        const balanceText = document.createElement('p');
        const balanceNote = document.createElement('p');
        balanceNote.className = 'fb-muted';
        balanceCard.append(balanceText, balanceNote);
        const ghostCard = card('今日代寫費');
        const ghostText = document.createElement('p');
        const ghostNote = document.createElement('p');
        ghostNote.className = 'fb-muted';
        ghostCard.append(ghostText, ghostNote);
        const pendingCard = card('待確認事項');
        pendingCard.classList.add('fb-wide', 'fb-pending-card');
        pendingCard.dataset.state = 'checking';
        const pendingHeading = pendingCard.querySelector('h2');
        pendingHeading.replaceChildren();
        const pendingTitle = document.createElement('span');
        pendingTitle.className = 'fb-pending-title';
        const pendingLamp = document.createElement('i');
        pendingLamp.className = 'fb-lamp';
        pendingLamp.setAttribute('aria-hidden', 'true');
        const pendingLabel = document.createElement('span');
        pendingLabel.textContent = '待確認事項';
        pendingTitle.append(pendingLamp, pendingLabel);
        const pendingCount = document.createElement('span');
        pendingCount.className = 'fb-pending-count';
        pendingCount.textContent = '正在確認…';
        pendingCount.setAttribute('aria-live', 'polite');
        pendingHeading.className = 'fb-pending-heading';
        pendingHeading.append(pendingTitle, pendingCount);
        const pendingList = document.createElement('div');
        pendingList.className = 'fb-list fb-pending-list';
        pendingCard.append(pendingList);
        const phoneUnreadCard = card('小手機未讀');
        phoneUnreadCard.classList.add('fb-phone-card');
        phoneUnreadCard.dataset.state = 'clear';
        const phoneCountText = document.createElement('p');
        phoneCountText.className = 'fb-phone-count';
        const phoneNote = document.createElement('p');
        phoneNote.className = 'fb-muted';
        phoneUnreadCard.append(phoneCountText, phoneNote);
        const recentCard = card('最近回合');
        recentCard.classList.add('fb-wide');
        const recentList = document.createElement('div');
        recentList.className = 'fb-list';
        recentCard.append(recentList);
        statusCard.classList.add('fb-connection-card');
        for (const metric of [idleCard, nextWakeCard, balanceCard, ghostCard]) metric.classList.add('fb-metric');
        overviewGrid.append(pendingCard, phoneUnreadCard, statusCard, idleCard, nextWakeCard, balanceCard, ghostCard, recentCard, accessCard);
        overviewPage.append(overviewGrid);

        const islePage = document.createElement('section');
        const isleGrid = document.createElement('div');
        isleGrid.className = 'fb-grid';
        const isleCard = card('島上資料');
        isleCard.classList.add('fb-wide', 'fb-isle-data');
        const isleContent = document.createElement('div');
        isleContent.className = 'fb-isle-content';
        const islePortrait = document.createElement('div');
        islePortrait.className = 'fb-isle-portrait';
        const portraitEmpty = document.createElement('p');
        portraitEmpty.className = 'fb-isle-no-portrait';
        portraitEmpty.textContent = '魚缸目前沒有提供可顯示的整套立繪。';
        islePortrait.append(portraitEmpty);
        const isleInfo = document.createElement('div');
        isleInfo.className = 'fb-isle-info';
        const isleStatus = document.createElement('p');
        isleStatus.className = 'fb-isle-status';
        const isleUpdated = document.createElement('p');
        isleUpdated.className = 'fb-muted';
        const personalGrid = document.createElement('dl');
        personalGrid.className = 'fb-personal-grid';
        const personalEmpty = document.createElement('p');
        personalEmpty.className = 'fb-muted';
        personalEmpty.textContent = '魚缸目前沒有提供這些個人資料。';
        personalGrid.append(personalEmpty);
        isleInfo.append(isleStatus, isleUpdated, personalGrid);
        isleContent.append(islePortrait, isleInfo);
        isleCard.append(isleContent);
        isleGrid.append(isleCard);
        islePage.append(isleGrid);

        const settingsPage = document.createElement('section');
        const settingsGrid = document.createElement('form');
        settingsGrid.className = 'fb-grid';
        const form = settingsGrid;
        const wakeCard = card('喚醒節奏');
        wakeCard.classList.add('fb-feature');
        const wakeFields = document.createElement('div');
        wakeFields.className = 'fb-settings-fields';
        const autoLabel = document.createElement('label');
        autoLabel.textContent = '自動喚醒間隔（分鐘）';
        const autoInput = document.createElement('input');
        autoInput.type = 'number';
        autoInput.min = '0';
        autoInput.max = '480';
        autoInput.step = '1';
        autoInput.required = true;
        autoInput.inputMode = 'numeric';
        autoInput.addEventListener('input', () => {
          const value = Number(autoInput.value);
          autoInput.setCustomValidity(autoInput.value && value > 0 && value < 5
            ? '請填 0（由她決定）或 5 到 480 分鐘。'
            : '');
        });
        autoLabel.append(autoInput);
        const autoInfo = document.createElement('p');
        autoInfo.className = 'fb-muted';
        autoInfo.textContent = '填 0 由她依回合決定；填 5–480 會固定間隔。';
        const manualLabel = document.createElement('label');
        manualLabel.textContent = '手動喚醒冷卻（分鐘）';
        const manualInput = document.createElement('input');
        manualInput.type = 'number';
        manualInput.min = '5';
        manualInput.max = '60';
        manualInput.step = '1';
        manualInput.required = true;
        manualInput.inputMode = 'numeric';
        manualLabel.append(manualInput);
        const manualInfo = document.createElement('p');
        manualInfo.className = 'fb-muted';
        manualInfo.textContent = '控制面板手動喚醒按鈕的冷卻時間，範圍 5–60 分鐘。';
        const autoGroup = document.createElement('div');
        autoGroup.className = 'fb-setting-field';
        autoGroup.append(autoLabel, autoInfo);
        const manualGroup = document.createElement('div');
        manualGroup.className = 'fb-setting-field';
        manualGroup.append(manualLabel, manualInfo);
        wakeFields.append(autoGroup, manualGroup);
        const wakeInfo = document.createElement('p');
        wakeInfo.className = 'fb-muted';
        wakeInfo.textContent = '自動喚醒設定變更後會自動保存，並從下一個成功的自主決定回合生效；已排定的下次喚醒不會倒改。手動喚醒冷卻只限制按鈕，不會改變她的自動喚醒時間。';
        const wakeSaveStatus = document.createElement('p');
        wakeSaveStatus.className = 'fb-muted';
        wakeSaveStatus.setAttribute('role', 'status');
        wakeSaveStatus.textContent = '自動喚醒設定變更後自動保存';
        wakeCard.append(wakeFields, wakeInfo, wakeSaveStatus);
        const phoneCard = card('小手機通知');
        phoneCard.classList.add('fb-feature');
        const phoneFields = document.createElement('div');
        phoneFields.className = 'fb-settings-fields';
        const phoneGroup = document.createElement('div');
        phoneGroup.className = 'fb-setting-field';
        const phoneModeLabel = document.createElement('label');
        phoneModeLabel.textContent = '來訊喚醒模式';
        const phoneModeInput = document.createElement('select');
        phoneModeInput.value = 'digest';
        for (const [value, text] of [['realtime', '即時'], ['digest', '摘要'], ['manual', '手動']]) {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = text;
          phoneModeInput.append(option);
        }
        phoneModeLabel.append(phoneModeInput);
        const phoneModeInfo = document.createElement('p');
        phoneModeInfo.className = 'fb-muted';
        phoneModeInfo.textContent = '即時：收到來訊後立即請求喚醒（小鎮每分鐘最多一次）；摘要：合併訊息後定時叫醒；手動：只累計待處理數，按手動喚醒後再看。鯨遇仍依小鎮提供的回合時限處理。';
        phoneGroup.append(phoneModeLabel, phoneModeInfo);
        const phoneDigestGroup = document.createElement('div');
        phoneDigestGroup.className = 'fb-setting-field';
        const phoneDigestLabel = document.createElement('label');
        phoneDigestLabel.textContent = '摘要喚醒間隔（分鐘）';
        const phoneDigestInput = document.createElement('input');
        phoneDigestInput.type = 'number';
        phoneDigestInput.min = '1';
        phoneDigestInput.max = '60';
        phoneDigestInput.step = '1';
        phoneDigestInput.value = '5';
        phoneDigestInput.required = true;
        phoneDigestInput.inputMode = 'numeric';
        phoneDigestLabel.append(phoneDigestInput);
        phoneDigestGroup.append(phoneDigestLabel);
        const phoneSaveStatus = document.createElement('p');
        phoneSaveStatus.className = 'fb-muted';
        phoneSaveStatus.setAttribute('role', 'status');
        phoneSaveStatus.textContent = '變更後自動保存';
        phoneFields.append(phoneGroup, phoneDigestGroup);
        phoneCard.append(phoneFields, phoneSaveStatus);
        phoneModeInput.addEventListener('change', () => {
          phoneDigestGroup.hidden = phoneModeInput.value !== 'digest';
          phoneDigestInput.required = phoneModeInput.value === 'digest';
          schedulePhoneSettingsSave();
        });
        phoneDigestInput.addEventListener('input', schedulePhoneSettingsSave);
        phoneDigestInput.addEventListener('change', schedulePhoneSettingsSave);
        const socialCard = card('鯨遇查看');
        socialCard.classList.add('fb-feature');
        const jingyuLabel = document.createElement('label');
        jingyuLabel.textContent = '鯨遇每日查看次數';
        const jingyuInput = document.createElement('input');
        jingyuInput.type = 'number';
        jingyuInput.min = '1';
        jingyuInput.step = '1';
        jingyuInput.required = true;
        jingyuInput.inputMode = 'numeric';
        jingyuLabel.append(jingyuInput);
        const jingyuInfo = document.createElement('p');
        jingyuInfo.className = 'fb-muted';
        jingyuInfo.textContent = '預設每天 10 次，最少 1 次；小鎮會依她清醒的時段分配查看時機，收到招呼或私訊時可能提前查看。';
        const socialFields = document.createElement('div');
        socialFields.className = 'fb-settings-fields';
        const socialGroup = document.createElement('div');
        socialGroup.className = 'fb-setting-field';
        socialGroup.append(jingyuLabel, jingyuInfo);
        socialFields.append(socialGroup);
        socialCard.append(socialFields);
        const promptLabel = document.createElement('label');
        promptLabel.textContent = '回合補充提示詞（最多 4000 字）';
        const promptArea = document.createElement('textarea');
        promptArea.maxLength = 4_000;
        promptArea.placeholder = '補充她在魚缸回合中的偏好、語氣或決策原則。不要放接入碼或其他憑證。';
        promptLabel.append(promptArea);
        const promptInfo = document.createElement('p');
        promptInfo.className = 'fb-muted';
        promptInfo.textContent = '補充提示會加在擴展內建回合提示後面，不會取代安全規則；儲存在本機魚缸設定檔，於下一次提示詞重建時生效。';
        const save = makeButton('儲存設定');
        save.type = 'submit';
        const formStatus = document.createElement('p');
        formStatus.setAttribute('role', 'status');
        const promptCard = card('內建回合提示');
        promptCard.classList.add('fb-wide');
        const promptDescription = document.createElement('p');
        promptDescription.className = 'fb-muted';
        promptDescription.textContent = '內建提示詞會教模型辨識各種回合、使用提交工具、遵守時限與確認流程。上方文字框只用於增加你的偏好。';
        const promptDetails = document.createElement('details');
        const promptSummary = document.createElement('summary');
        promptSummary.textContent = '展開內建提示詞';
        const promptPre = document.createElement('pre');
        promptDetails.append(promptSummary, promptPre);
        promptCard.append(promptDescription, promptLabel, promptInfo, promptDetails, save, formStatus);
        settingsGrid.append(wakeCard, phoneCard, socialCard, promptCard);
        settingsPage.append(settingsGrid);

        shell.append(header, feedback, page === 'overview' ? overviewPage : page === 'settings' ? settingsPage : islePage);
        let busy = false;
        let pendingFingerprint = '';
        let recentFingerprint = '';
        let settingsFingerprint = '';
        let settingsDirty = false;
        let wakeSettingsDirty = false;
        let phoneSettingsDirty = false;
        let wakeSaveTimer;
        let phoneSaveTimer;
        let accessCodeMessagePinned = false;
        let portraitObjectUrl;
        let portraitSource = '';
        let portraitRequestSource = '';
        ctx.own({ dispose() { if (portraitObjectUrl) URL.revokeObjectURL(portraitObjectUrl); } });

        async function call(method, args = []) {
          if (busy) return null;
          busy = true;
          try {
            const result = await ctx.invoke(method, args);
            if (result?.message) feedback.textContent = result.message;
            return result;
          } catch {
            feedback.textContent = '操作失敗，請稍後重試。';
            return null;
          } finally {
            busy = false;
            await renderLocal();
          }
        }

        function renderPending(data) {
          pendingList.replaceChildren();
          const consents = data.consents ?? [];
          const proposals = data.proposals ?? [];
          const phoneCount = Number.isSafeInteger(data.pendingPhoneEvents) ? data.pendingPhoneEvents : 0;
          const total = consents.length + proposals.length;
          pendingCard.dataset.state = total ? 'pending' : 'clear';
          pendingCount.textContent = total ? `${total} 項待確認` : '目前沒有待確認';
          phoneUnreadCard.dataset.state = phoneCount ? 'pending' : 'clear';
          phoneCountText.textContent = `${phoneCount} 則`;
          phoneNote.textContent = phoneCount
            ? '尚未交給她查看；依設定的即時、摘要或手動模式處理。'
            : '目前沒有未讀訊息。';
          for (const item of consents) {
            const entry = document.createElement('article');
            entry.className = 'fb-card';
            const heading = document.createElement('h3');
            heading.textContent = `交往同意：${item.name}`;
            const desc = document.createElement('p');
            desc.textContent = '她提出了交往請求，請選擇是否同意。';
            const actions = document.createElement('div');
            actions.className = 'fb-actions';
            for (const [label, value] of [['同意', 'yes'], ['不同意', 'no'], ['稍後再說', 'not_now']]) {
              const button = makeButton(label);
              button.addEventListener('click', () => call('consent', [item.id, value]), { signal: ctx.signal });
              actions.append(button);
            }
            entry.append(heading, desc, actions);
            pendingList.append(entry);
          }
          for (const item of proposals) {
            const entry = document.createElement('article');
            entry.className = 'fb-card fb-op';
            const view = describeProposal(item.proposal);
            const heading = document.createElement('h3');
            heading.textContent = view.title;
            entry.append(heading);
            const params = document.createElement('dl');
            params.className = 'fb-params';
            for (const [key, value] of view.params) {
              const dt = document.createElement('dt');
              dt.textContent = key;
              const dd = document.createElement('dd');
              dd.textContent = value;
              params.append(dt, dd);
            }
            entry.append(params);
            const raw = document.createElement('details');
            const rawTitle = document.createElement('summary');
            rawTitle.textContent = '展開查看原始操作指令';
            const rawBody = document.createElement('pre');
            rawBody.textContent = JSON.stringify(item.proposal, null, 2);
            raw.append(rawTitle, rawBody);
            entry.append(raw);
            const note = document.createElement('p');
            note.className = 'fb-muted';
            note.textContent = '確認前請核對操作、數量與價格。魚缸可能依島上規則自動兌換，餘額或實際費用以小鎮回執為準。';
            entry.append(note);
            const actions = document.createElement('div');
            actions.className = 'fb-actions';
            const approve = makeButton('我已核對，確認執行');
            approve.addEventListener('click', () => call('proposal', [item.id, true]), { signal: ctx.signal });
            const reject = makeButton('略過');
            reject.addEventListener('click', () => call('proposal', [item.id, false]), { signal: ctx.signal });
            actions.append(approve, reject);
            entry.append(actions);
            pendingList.append(entry);
          }
          if (!pendingList.childElementCount) {
            const empty = makeEmpty('目前沒有需要你處理的事項。待確認的操作或同意請求會顯示在這裡。');
            empty.className = 'fb-pending-empty';
            pendingList.append(empty);
          }
        }

        function renderRecent(turns) {
          recentList.replaceChildren();
          for (const turn of turns ?? []) {
            const entry = document.createElement('article');
            entry.className = 'fb-card fb-recent-entry';
            const summary = document.createElement('div');
            const head = document.createElement('div');
            head.className = 'fb-recent-meta';
            const heading = document.createElement('h3');
            heading.textContent = `${KIND_NAMES[turn.kind] ?? turn.kind} 回合`;
            const badge = document.createElement('span');
            badge.className = 'fb-pill';
            badge.textContent = turn.status;
            const time = document.createElement('p');
            time.className = 'fb-muted';
            time.textContent = new Date(turn.receivedAt).toLocaleString();
            head.append(heading, badge, time);
            summary.className = 'fb-recent-action';
            summary.textContent = typeof turn.summary === 'string' ? turn.summary : describeRecentAction(turn);
            entry.append(head, summary);
            recentList.append(entry);
          }
          if (!recentList.childElementCount) recentList.append(makeEmpty('本次啟動後尚未收到回合。'));
        }

        async function renderLocal() {
          if (ctx.signal.aborted) return;
          try {
            const data = await ctx.invoke('status');
            if (ctx.signal.aborted) return;
            connection.className = 'fb-muted fb-subtitle';
            connection.textContent = page === 'overview' ? '查看連線、待確認事項與帳務'
              : page === 'settings' ? '調整喚醒方式與回合偏好' : '島上內容已整理為易讀條列';
            if (data.codeConfigured && document.activeElement !== accessCode) accessCode.value = '';
            if (!accessCodeMessagePinned && !accessCode.value) {
              accessCodeStatus.textContent = data.codeConfigured ? '已填入' : '尚未填入';
            }
            statusText.textContent = data.status ?? '狀態未知';
            statusText.className = data.status === '已連線' ? 'fb-good' : 'fb-bad';
            statusText.classList.add('fb-connection');
            if (page === 'overview') {
              const wakeDisplay = formatWakeDisplay(data);
              idleText.textContent = wakeDisplay.interval;
              idleNote.textContent = wakeDisplay.note;
              nextWakeText.textContent = wakeDisplay.countdown;
            }
            wake.disabled = data.status !== '已連線' || data.wakeAfter > 0;
            wake.textContent = data.wakeAfter > 0
              ? `手動喚醒（${Math.ceil(data.wakeAfter / 1000)} 秒後可用）` : '手動喚醒';
            if (page === 'overview') {
          const pendingKey = JSON.stringify([data.consents ?? [], data.proposals ?? [], data.pendingPhoneEvents ?? 0]);
              if (pendingKey !== pendingFingerprint) {
                pendingFingerprint = pendingKey;
                renderPending(data);
              }
              const recentKey = JSON.stringify((data.recentTurns ?? []).map(({ id, status, answer }) => [id, status, answer]));
              if (recentKey !== recentFingerprint) {
                recentFingerprint = recentKey;
                renderRecent(data.recentTurns);
              }
            }
            const settings = data.settings ?? {};
            const settingsKey = JSON.stringify(settings);
            if (page === 'settings' && settingsKey !== settingsFingerprint && !settingsDirty && !wakeSettingsDirty && !phoneSettingsDirty && !settingsPage.contains(document.activeElement)) {
              settingsFingerprint = settingsKey;
              autoInput.value = settings.autoWakeMinutes == null ? '0' : String(settings.autoWakeMinutes);
              manualInput.value = String(settings.manualWakeMinutes ?? 5);
              jingyuInput.value = String(settings.jingyuPerDay ?? 10);
              phoneModeInput.value = settings.phoneNotifyMode ?? 'digest';
              phoneDigestInput.value = String(settings.phoneDigestMinutes ?? 5);
              phoneDigestGroup.hidden = phoneModeInput.value !== 'digest';
              phoneDigestInput.required = phoneModeInput.value === 'digest';
              promptArea.value = settings.turnPrompt ?? '';
            }
          } catch {
            connection.textContent = '無法讀取連線狀態';
            wake.disabled = true;
            if (page === 'overview' && pendingCard.dataset.state === 'checking') {
              pendingCard.dataset.state = 'checking';
              pendingCount.textContent = '暫時無法讀取';
              pendingList.replaceChildren(makeEmpty('連線狀態讀取失敗，待確認事項暫時無法更新。'));
            }
          }
        }

        async function refreshOverview() {
          const data = await call('overview');
          if (!data) return;
          const rawStatus = data.status ?? {};
          const amount = rawStatus.piggy_yuan ?? rawStatus.balance_yuan;
          balanceText.textContent = amount == null ? '目前讀不到餘額' : `${amount} 元`;
          balanceNote.textContent = rawStatus.piggy_stale ? '這是小鎮上次讀到的餘額，不是即時數字。'
            : rawStatus.piggy_known === false ? (rawStatus.piggy_note ?? '餘額未知；未知不代表沒有餘額。') : '餘額以小鎮帳戶資料為準。';
          const ghost = rawStatus.ghost_today ?? {};
          ghostText.textContent = `${ghost.yuan ?? '0.00'} 元 · ${ghost.n ?? 0} 次`;
          ghostNote.textContent = [ghost.line, ghost.not_charged ? `其中 ${ghost.not_charged} 次未扣款` : ''].filter(Boolean).join(' · ')
            || '顯示今天的代寫費；是否代寫以魚缸帳單為準。';
          const updatedAt = Number(data.updatedAt);
          refreshed.textContent = Number.isFinite(updatedAt) && updatedAt > 0
            ? `帳務資料更新：${new Date(updatedAt).toLocaleTimeString()}`
            : '尚未取得魚缸資料。';
        }

        async function refreshIsland() {
          const data = await ctx.invoke('overview');
          if (!data || ctx.signal.aborted) return;
          const status = data.status ?? {};
          const isle = status.isle ?? {};
          if (isle.here === true) {
            isleStatus.textContent = formatIsleList(status.now_line)[0] || '她目前在島上。';
          } else {
            isleStatus.textContent = isle.open === false ? '魚缸島目前未開放。' : '她目前不在島上。';
          }
          const updatedAt = Number(data.updatedAt);
          const personalUpdatedAt = Number(data.personalUpdatedAt);
          isleUpdated.textContent = Number.isFinite(updatedAt) && updatedAt > 0
            ? `島況 ${new Date(updatedAt).toLocaleTimeString()} · 個人資料 ${Number.isFinite(personalUpdatedAt) && personalUpdatedAt > 0 ? new Date(personalUpdatedAt).toLocaleTimeString() : '尚未取得'}`
            : '尚未取得島上資料。';
          personalGrid.replaceChildren();
          const personal = data.personal ?? {};
          const personalLabels = [
            ['coin', '鯨幣'], ['ticket', '飯票'], ['exchangeRate', '兌換所匯率'],
            ['identity', '身份'], ['residence', '住處'], ['location', '位置'],
          ];
          for (const [key, label] of personalLabels) {
            const value = personal[key];
            if (typeof value !== 'string' || !value.trim()) continue;
            const item = document.createElement('div');
            item.className = 'fb-personal-item';
            const term = document.createElement('dt');
            term.textContent = label;
            const definition = document.createElement('dd');
            definition.textContent = value;
            item.append(term, definition);
            personalGrid.append(item);
          }
          if (!personalGrid.childElementCount) personalGrid.append(personalEmpty);
          const portraitUrl = typeof data.portrait?.full === 'string' ? data.portrait.full : '';
          if (portraitUrl && portraitSource !== portraitUrl && portraitRequestSource !== portraitUrl) {
            portraitRequestSource = portraitUrl;
            portraitEmpty.textContent = '正在載入整套立繪…';
            islePortrait.replaceChildren(portraitEmpty);
            void ctx.invokeBinary('portraitImage').then((blob) => {
              if (ctx.signal.aborted || portraitRequestSource !== portraitUrl) return;
              portraitRequestSource = '';
              if (blob.type !== 'image/webp' || !blob.size) {
                portraitEmpty.textContent = '立繪圖片暫時無法載入。';
                return;
              }
              if (portraitObjectUrl) URL.revokeObjectURL(portraitObjectUrl);
              portraitObjectUrl = URL.createObjectURL(blob);
              portraitSource = portraitUrl;
              const image = document.createElement('img');
              image.src = portraitObjectUrl;
              image.alt = '她在魚缸島上的整套立繪';
              image.addEventListener('error', () => {
                if (portraitObjectUrl) URL.revokeObjectURL(portraitObjectUrl);
                portraitObjectUrl = undefined;
                portraitSource = '';
                islePortrait.replaceChildren(portraitEmpty);
                portraitEmpty.textContent = '立繪圖片暫時無法顯示。';
              }, { once: true, signal: ctx.signal });
              islePortrait.replaceChildren(image);
            }).catch(() => {
              if (ctx.signal.aborted || portraitRequestSource !== portraitUrl) return;
              portraitRequestSource = '';
              portraitEmpty.textContent = '立繪圖片暫時無法載入。';
            });
          } else if (!portraitUrl) {
            if (portraitObjectUrl) URL.revokeObjectURL(portraitObjectUrl);
            portraitObjectUrl = undefined;
            portraitSource = '';
            portraitRequestSource = '';
            portraitEmpty.textContent = isle.here === true
              ? '魚缸目前沒有提供可顯示的整套立繪。'
              : '她上島後，這裡會顯示魚缸提供的整套立繪。';
            islePortrait.replaceChildren(portraitEmpty);
          } else if (portraitSource === portraitUrl) {
            // Keep the existing object URL while the status and personal data refresh.
          } else {
            portraitEmpty.textContent = '正在載入整套立繪…';
          }
        }

        function schedulePhoneSettingsSave() {
          phoneSettingsDirty = true;
          phoneSaveStatus.textContent = '變更已暫存，正在自動保存…';
          clearTimeout(phoneSaveTimer);
          phoneSaveTimer = setTimeout(() => { void savePhoneSettings(); }, 500);
        }

        function scheduleWakeSettingsSave() {
          wakeSettingsDirty = true;
          wakeSaveStatus.textContent = '變更已暫存，正在自動保存…';
          clearTimeout(wakeSaveTimer);
          wakeSaveTimer = setTimeout(() => { void saveWakeSettings(); }, 500);
        }

        async function saveWakeSettings() {
          if (ctx.signal.aborted) return;
          const autoRaw = autoInput.value.trim();
          const autoValue = Number(autoRaw);
          const manualValue = Number(manualInput.value);
          const autoValid = autoRaw !== '' && Number.isInteger(autoValue) && (autoValue === 0 || (autoValue >= 5 && autoValue <= 480));
          const manualValid = Number.isInteger(manualValue) && manualValue >= 5 && manualValue <= 60;
          if (!autoValid || !manualValid) {
            wakeSaveStatus.textContent = '自動間隔填 0 或 5–480；手動冷卻填 5–60 分鐘，修正後會自動保存。';
            return;
          }
          if (busy) {
            wakeSaveTimer = setTimeout(() => { void saveWakeSettings(); }, 500);
            return;
          }
          wakeSaveStatus.textContent = '正在自動保存…';
          const result = await call('saveSettings', [{
            autoWakeMinutes: autoValue === 0 ? null : autoValue,
            manualWakeMinutes: manualValue,
          }]);
          if (result?.ok) {
            wakeSettingsDirty = false;
            settingsFingerprint = JSON.stringify(result.settings);
            wakeSaveStatus.textContent = '已保存；新的間隔在下一個成功回合生效。';
          } else {
            wakeSettingsDirty = true;
            wakeSaveStatus.textContent = result?.message ?? '自動保存失敗，請稍後再改一次。';
          }
        }

        async function savePhoneSettings() {
          if (ctx.signal.aborted) return;
          const mode = phoneModeInput.value;
          const parsedMinutes = Number(phoneDigestInput.value);
          if (mode === 'digest' && (!Number.isInteger(parsedMinutes) || parsedMinutes < 1 || parsedMinutes > 60)) {
            phoneSettingsDirty = true;
            phoneSaveStatus.textContent = '摘要間隔請填 1–60 的整數，修正後會自動保存。';
            return;
          }
          if (busy) {
            phoneSaveTimer = setTimeout(() => { void savePhoneSettings(); }, 500);
            return;
          }
          phoneSaveStatus.textContent = '正在自動保存…';
          const payload = { phoneNotifyMode: mode };
          if (mode === 'digest') payload.phoneDigestMinutes = parsedMinutes;
          const result = await call('saveSettings', [payload]);
          if (result?.ok) {
            phoneSettingsDirty = false;
            settingsFingerprint = JSON.stringify(result.settings);
            phoneSaveStatus.textContent = '已自動保存';
          } else {
            phoneSettingsDirty = true;
            phoneSaveStatus.textContent = result?.message ?? '自動保存失敗，請稍後再改一次。';
          }
        }

        wake.addEventListener('click', () => call('wake'), { signal: ctx.signal });
        accessCode.addEventListener('input', () => {
          accessCodeMessagePinned = false;
          accessCodeStatus.textContent = '輸入中；離開欄位後自動保存';
        }, { signal: ctx.signal });
        accessCode.addEventListener('change', async () => {
          const value = accessCode.value.trim();
          if (!value) return;
          if (!/^fbo_[A-Za-z0-9_-]+$/.test(value)) {
            accessCodeMessagePinned = true;
            accessCodeStatus.textContent = '格式不正確；接入碼應以 fbo_ 開頭。';
            return;
          }
          accessCodeMessagePinned = true;
          accessCodeStatus.textContent = '正在保存接入碼…';
          const result = await call('saveTownCode', [value]);
          accessCode.value = '';
          accessCodeStatus.textContent = result?.ok
            ? '已自動保存並填入；欄位已清空。'
            : (result?.message ?? '保存失敗；請確認接入碼後重試。');
        }, { signal: ctx.signal });
        form.addEventListener('submit', async (event) => {
          event.preventDefault();
          clearTimeout(wakeSaveTimer);
          clearTimeout(phoneSaveTimer);
          formStatus.textContent = '正在儲存…';
          const autoWakeMinutes = Number(autoInput.value) === 0 ? null : Number(autoInput.value);
          const result = await call('saveSettings', [{
            autoWakeMinutes, manualWakeMinutes: Number(manualInput.value),
            jingyuPerDay: Number(jingyuInput.value), phoneNotifyMode: phoneModeInput.value,
            phoneDigestMinutes: Number(phoneDigestInput.value), turnPrompt: promptArea.value,
          }]);
          if (result?.ok) {
            settingsDirty = false;
            wakeSettingsDirty = false;
            phoneSettingsDirty = false;
            settingsFingerprint = JSON.stringify(result.settings);
            phoneSaveStatus.textContent = '已自動保存';
            wakeSaveStatus.textContent = '已保存；新的間隔在下一個成功回合生效。';
          }
          formStatus.textContent = result?.message ?? '設定未儲存。';
        }, { signal: ctx.signal });
        form.addEventListener('input', (event) => {
          if (event.target === autoInput || event.target === manualInput) scheduleWakeSettingsSave();
          else if (event.target !== phoneModeInput && event.target !== phoneDigestInput) settingsDirty = true;
        }, { signal: ctx.signal });
        ctx.root.replaceChildren(style, root);
        void renderLocal();
        ctx.interval(renderLocal, 3_000);
        if (page === 'overview') {
          void refreshOverview();
          ctx.interval(refreshOverview, 60_000);
        } else if (page === 'isle') {
          void refreshIsland();
          ctx.interval(refreshIsland, 60_000);
        } else {
          promptPre.textContent = '載入內建提示詞…';
          void ctx.invoke('promptTemplate').then((result) => { promptPre.textContent = result.prompt ?? ''; })
            .catch(() => { promptPre.textContent = '無法載入內建提示詞。'; });
        }
}

function makeButton(text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  return button;
}

function addOption(select, value, text) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = text;
  select.append(option);
}

function card(title) {
  const section = document.createElement('section');
  section.className = 'fb-card';
  const heading = document.createElement('h2');
  heading.textContent = title;
  section.append(heading);
  return section;
}

function makeEmpty(text) {
  const empty = document.createElement('p');
  empty.className = 'fb-muted';
  empty.textContent = text;
  return empty;
}

export function describeRecentAction(turn) {
  if (!turn || turn.status !== '已提交') {
    return turn?.status === '處理中' ? '正在整理回合回覆。' : '這回合尚未完成。';
  }
  if (turn.kind === 'visit') return '在串門時回覆了對方。';
  if (turn.kind === 'activity') return '在活動中回應了一句。';
  if (turn.kind === 'game') return '在牌桌送出了一步回應。';
  if (turn.kind === 'jingyu') return '在鯨遇打招呼或回應了魚友。';
  let value;
  try { value = JSON.parse(turn.answer ?? ''); } catch { return '已完成一次自主決定。'; }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '已完成一次自主決定。';
  let decision = value;
  if (typeof value.answer === 'string') {
    try {
      const nested = JSON.parse(value.answer);
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) decision = { ...nested, ...value };
    } catch { /* non-agency replies stay summarized by turn kind */ }
  }
  const operation = decision.world && typeof decision.world === 'object' ? decision.world : undefined;
  const action = String(operation?.do ?? decision.goto?.place ?? decision.action ?? '');
  if (!action || action === 'none' || action === 'rest') return '選擇暫時休息，等待下一次喚醒。';
  if (decision.phone?.length) return '決定傳訊聯絡魚友。';
  const label = ACTION_NAMES[action];
  if (!label) return '決定進行一項島上活動。';
  const destination = [operation?.to, operation?.place, decision.goto?.target]
    .find((item) => typeof item === 'string' && item.trim() && !/^(?:f|s|ot|spot|lot|item)_/iu.test(item));
  if (action === 'visit' && destination) return `決定去「${destination}」串門。`;
  if (action === 'walk' && destination) return `決定前往「${destination}」。`;
  return `決定${label}。`;
}

export function formatWakeDisplay(data = {}) {
  const configured = Number.isInteger(data.settings?.autoWakeMinutes) && data.settings.autoWakeMinutes > 0
    ? data.settings.autoWakeMinutes : null;
  const mode = data.nextWakeMode === 'ai' || data.nextWakeMode === 'fixed' ? data.nextWakeMode : undefined;
  let scheduled = Number.isInteger(data.nextWakeMinutes) && data.nextWakeMinutes >= 5 && data.nextWakeMinutes <= 480
    ? data.nextWakeMinutes : undefined;
  if (scheduled === undefined && data.nextWakeAt && data.lastAgencyAt) {
    const inferred = Math.round((data.nextWakeAt - data.lastAgencyAt) / 60_000);
    if (Number.isFinite(inferred) && inferred > 0) scheduled = inferred;
  }

  let interval;
  let note;
  if (configured !== null) {
    interval = `${configured} 分鐘`;
    if (!data.nextWakeAt) {
      note = `固定設定 ${configured} 分鐘；下一個成功回合交卷時開始排程。`;
    } else if (mode === 'fixed' && scheduled === configured) {
      note = `固定 ${configured} 分鐘；AI 回覆其他時間時，擴展會以這個設定送交小鎮。`;
    } else {
      const previous = scheduled === undefined ? '既有' : mode === 'ai' ? `AI 選的 ${scheduled} 分鐘` : mode === 'fixed' ? `固定的 ${scheduled} 分鐘` : `既有 ${scheduled} 分鐘`;
      note = `目前固定設定 ${configured} 分鐘；這次倒數仍是${previous}排程，下一個成功回合才套用新設定。`;
    }
  } else if (mode === 'ai' && scheduled !== undefined) {
    interval = `${scheduled} 分鐘`;
    note = `這次由 AI 選擇 ${scheduled} 分鐘後再醒。`;
  } else if (mode === 'fixed' && scheduled !== undefined) {
    interval = '由 AI 決定';
    note = `目前已改為由 AI 決定；這次倒數仍按固定 ${scheduled} 分鐘排定，下一個成功回合才由 AI 選時間。`;
  } else if (scheduled !== undefined) {
    interval = '由 AI 決定';
    note = `目前倒數約 ${scheduled} 分鐘；舊排程來源未記錄，之後的設定會在下一個成功回合生效。`;
  } else {
    interval = '由 AI 決定';
    note = '取得自主決定回合並成功交卷後，會顯示本次安排。';
  }

  const countdown = data.nextWakeAt
    ? typeof data.wakeInMs === 'number' && data.wakeInMs > 0
      ? `${Math.max(1, Math.ceil(data.wakeInMs / 60_000))} 分鐘後` : '時間已到'
    : '尚未排定';
  return { interval, note, countdown };
}

const ISLE_LABELS = {
  name: '名稱', title: '項目', label: '項目', text: '內容', line: '近況', description: '說明', desc: '說明',
  status: '狀態', state: '狀態', location: '位置', place: '地點', where: '位置', balance: '餘額',
  piggy_yuan: '帳戶餘額', coin: '鯨幣', yuan: '金額', price: '價格', count: '數量', n: '數量',
  land: '土地', lot: '地塊', shop: '店鋪', crop: '作物', item: '物品', next_at: '下次時間', due_at: '到期時間',
};
const HIDDEN_ISLE_KEYS = new Set(['id', 'fish_id', 'spot_id', 'lot_id', 'item_id', 'run_id', 'ref', 'code', 'ok', 'type', 'kind', 'topic', 'page', 'next', 'pics', 'do', 'action', 'raw', 'query']);

function readableValue(value) {
  if (value == null || typeof value === 'object') return '';
  if (typeof value === 'boolean') return value ? '是' : '否';
  return String(value).trim();
}

function readableItem(value) {
  if (typeof value === 'string' || typeof value === 'number') return readableValue(value);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  const headline = readableValue(value.name ?? value.title ?? value.label);
  const text = readableValue(value.text ?? value.line ?? value.description ?? value.desc);
  const details = Object.entries(value).flatMap(([key, child]) => {
    if (HIDDEN_ISLE_KEYS.has(key) || /(?:^|_)id$/iu.test(key)
      || ['name', 'title', 'label', 'text', 'line', 'description', 'desc'].includes(key)) return [];
    const display = readableValue(child);
    if (display) return [`${ISLE_LABELS[key] ?? '補充'}：${display}`];
    if (Array.isArray(child)) {
      const values = child.map(readableItem).filter(Boolean);
      return values.length ? [`${ISLE_LABELS[key] ?? '補充'}：${values.join('、')}`] : [];
    }
    if (child && typeof child === 'object') {
      const nested = readableItem(child);
      return nested ? [`${ISLE_LABELS[key] ?? '補充'}：${nested}`] : [];
    }
    return [];
  });
  return [headline, text, ...details].filter(Boolean).join('；');
}

export function formatIsleList(data) {
  const raw = [];
  if (typeof data === 'string' || typeof data === 'number') raw.push(String(data));
  else if (Array.isArray(data)) raw.push(...data.map(readableItem));
  else if (data && typeof data === 'object') {
    if (typeof data.text === 'string') raw.push(data.text);
    if (Array.isArray(data.items)) raw.push(...data.items.map(readableItem));
    if (!raw.length) raw.push(readableItem(data));
  }
  const results = [];
  const seen = new Set();
  for (const entry of raw) {
    const prepared = String(entry ?? '')
      .replace(/```[\s\S]*?```/gu, ' ')
      .replace(/`[^`\n]*`/gu, ' ')
      .replace(/[（(][^）)]*(?:look|habit|taste|world\.do|turn\.packet|kind\s+agency|within_s|sprite_[a-z_]+)[^）)]*[）)]/giu, ' ')
      .replace(/岛上的内容在\s*turn\.packet\.isle[^；;。\n]*/giu, ' ')
      .replace(/不用写\s*go\s*[,，]\s*写\s*leave\s*也不会离岛/giu, ' ')
      .replace(/每个决定回合(?:\s*[（(]kind\s+agency[）)])?\s*她都在岛上/giu, ' ')
      .replace(/\{[^{}\n]*\}|\[[^\[\]\n]*\]/gu, ' ');
    for (const part of prepared.split(/[\r\n，,；;。！？]+/u)) {
      const line = part.replace(/\s+/gu, ' ').replace(/^[\s:：·、-]+|[\s:：·、-]+$/gu, '').trim();
      if (!line || line.length < 2 || /(?:turn\.packet|world\.do|\b(?:look|kind|agency|within_s|static|json|api)\b|\b[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_]*\b|[{}[\]])/iu.test(line)) continue;
      if (/^(?:写法|用法|格式|請求|回合類型)[:：]?/u.test(line)) continue;
      if (!seen.has(line)) { seen.add(line); results.push(line); }
    }
  }
  return results.slice(0, 40);
}

export function formatIsleResponse(data) {
  if (typeof data === 'string') return cleanIslandText(data) || '魚缸未提供可讀的島上近況。';
  if (!data || typeof data !== 'object') return '魚缸未提供可讀的島上近況。';
  const text = cleanIslandText(readableValue(data.text));
  if (text) return text;
  const items = Array.isArray(data.items) ? data.items : [];
  const lines = items.map(readableItem).filter(Boolean).map((item) => `• ${item}`);
  if (lines.length) return lines.join('\n');
  const fallback = readableItem(data);
  return fallback || '魚缸未提供可讀的島上近況。';
}

function cleanIslandText(value) {
  const cleaned = String(value ?? '')
    .replace(/```[\s\S]*?```/gu, '')
    .replace(/`[^`\n]*`/gu, '')
    .replace(/\{[^{}\n]*:[^{}\n]*\}/gu, '')
    .replace(/[（(]\s*写法\s*[:：]\s*look\s+怎么做\s+habit\s*[）)]/giu, '（可查詢個人習慣）')
    .replace(/[（(]\s*写法\s*[:：]\s*look\s+怎么做\s+taste\s*[）)]/giu, '（可查詢飲食口味）')
    .replace(/每个决定回合\s*[（(]\s*kind\s+agency\s*[）)]/giu, '每個自主決定回合')
    .replace(/岛上的内容在\s*turn\.packet\.isle\s*[（(]\s*static\s*规范版本\s*[,，]\s*within_s\s*秒内回\s*[）)]/giu, '島上的近況會定時更新')
    .replace(/不用写\s*go\s*[,，]\s*写\s*leave\s*也不会离岛/giu, '回合中不會自動離島')
    .replace(/turn\.packet\.isle/giu, '島上狀況')
    .replace(/\bkind\s+agency\b/giu, '自主決定回合')
    .replace(/\bwithin_s\b/giu, '更新間隔')
    .replace(/\bstatic\b/giu, '固定資訊')
    .replace(/\b(?:kind|agency|go|leave|look|do)\b/giu, '')
    .replace(/\b[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_]*\b/gu, '')
    .replace(/\b(?:[A-Za-z][\w$-]*\.)+[A-Za-z][\w$-]*\b/gu, '')
    .split(/\r?\n/u)
    .filter((line) => !/^\s*(?:[A-Za-z_$][\w$.-]*\s*[:=]|[{}\[\]]|```)/u.test(line))
    .map((line) => line.replace(/[（(]\s*[，,、:：-]*\s*[）)]/gu, '').replace(/\s+/gu, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .trim();
  return cleaned.length > 1_200 ? `${cleaned.slice(0, 1_200).trimEnd()}…` : cleaned;
}

function describeProposal(proposal) {
  if (!proposal || typeof proposal !== 'object') return { title: '待確認操作', params: [] };
  if (proposal.kind === 'agency') {
    const answer = proposal.answer ?? {};
    return {
      title: '報名遊戲',
      params: Object.entries(answer).map(([key, value]) => [PARAM_NAMES[key] ?? key, present(value, key)]),
    };
  }
  if (proposal.kind === 'goto') {
    const goto = proposal.goto ?? {};
    return {
      title: ACTION_NAMES[goto.place] ?? `島上操作：${String(goto.place ?? '未知')}`,
      params: Object.entries(goto).filter(([key]) => key !== 'place')
        .map(([key, value]) => [PARAM_NAMES[key] ?? key, present(value, key)]),
    };
  }
  const world = proposal.world ?? {};
  const action = String(world.do ?? '未知操作');
  return {
    title: ACTION_NAMES[action] ?? `島上操作：${action}`,
    params: Object.entries(world).filter(([key]) => key !== 'do')
      .map(([key, value]) => [key === 'spot' && action === 'table' ? '牌桌編號' : PARAM_NAMES[key] ?? key, present(value, key)]),
  };
}

function present(value, key) {
  if (key === 'game' && typeof value === 'string') return GAME_NAMES[value] ?? value;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}
