// ためしの画面用の受付。config.js の gasUrl が空の時だけ使う。本物の受付（gas/Code.gs）と同じ形で返す。
// 何もどこにも送らない。画面を閉じると消える。
(() => {
  const today = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  const ym = today.slice(0, 7);
  const day = n => ym + '-' + String(Math.min(n, Number(today.slice(8)))).padStart(2, '0');
  const KAMOKU = ['旅費交通費', '燃料費', '会議費', '交際費', '消耗品費', '福利厚生費', '通信費', '支払手数料', '租税公課', '新聞図書費'];
  const ZEI = ['適格10%', '適格8%', '10%', '8%', '非課税'];
  const KM_YEN = 14.4;
  const me = { name: 'あなた', userId: 'u-me', dept: '小田原営業所', keiri: true, lastKm: 31282 };
  let payees = ['JR東日本', '小田急電鉄', '箱根登山鉄道', 'ETC（高速道路）', 'NEXCO中日本', 'タイムズ24株式会社', '三井のリパーク', 'ENEOS', 'EneJet'];
  const anken = ['事務所', '倉庫', 'Aビル', 'B病院', 'Cホテル', 'D施設'];
  let seq = 100;
  const mk = o => Object.assign({ id: 'd' + (++seq), at: new Date().toISOString(), inv: '', hasPhoto: false, kind: '領収書なし', status: 'sent', reason: '', kmFrom: 0, kmTo: 0 }, o);
  let items = [
    mk({ userId: 'u-me', who: 'あなた', date: day(3), kamoku: '旅費交通費', anken: '倉庫', payee: 'タイムズ24株式会社', naiyo: '駐車場代', zei: '適格10%', amount: 1100, status: 'ok' }),
    mk({ userId: 'u-me', who: 'あなた', date: day(1), kamoku: '旅費交通費', anken: '事務所', payee: '三井のリパーク', naiyo: '駐車場代', zei: '適格10%', amount: 600, status: 'back', reason: '月日が領収書と違います' }),
    mk({ userId: 'u-a', who: '社員A', date: day(1), kamoku: '旅費交通費', anken: 'Cホテル', payee: 'NEXCO中日本', naiyo: '高速代', zei: '適格10%', amount: 2380 }),
    mk({ userId: 'u-a', who: '社員A', date: day(2), kamoku: '福利厚生費', anken: 'Cホテル', payee: 'セブンイレブン', naiyo: '飲み物', zei: '適格8%', amount: 648 }),
    mk({ userId: 'u-b', who: '社員B', date: day(2), kamoku: '燃料費', anken: 'B病院', payee: 'ENEOS', naiyo: 'ガソリン代', zei: '適格10%', amount: 5120 }),
  ];
  const dept = { 'u-me': '小田原営業所', 'u-a': '小田原営業所', 'u-b': '小田原営業所' };
  // 読み取りの代わり：撮るたびに、決まった3つを順に返す
  const SAMPLES = [
    [{ date: day(4), kamoku: '燃料費', payee: 'ENEOS', payeeHint: '', naiyo: 'ガソリン代', zei: '適格10%', amount: 5120, inv: 'T1234567890123' }],
    [{ date: day(1), kamoku: '旅費交通費', payee: 'JR東日本', payeeHint: '', naiyo: '小田原→国府津', zei: '適格10%', amount: 200, inv: '' },
     { date: day(1), kamoku: '旅費交通費', payee: 'JR東日本', payeeHint: '', naiyo: '国府津→小田原', zei: '適格10%', amount: 200, inv: '' },
     { date: day(2), kamoku: '旅費交通費', payee: '小田急電鉄', payeeHint: '', naiyo: '小田原→新松田', zei: '適格10%', amount: 280, inv: '' }],
    [{ date: '', kamoku: '', payee: '', payeeHint: '小田原パーキング', naiyo: '駐車場代', zei: '10%', amount: 3000, inv: '' }],
  ];
  let shot = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const need = c => { if (!c) throw new Error('need_fields'); };

  window.DEMO_API = async req => {
    await wait(req.action === 'read' ? 1100 : 250);
    switch (req.action) {
      case 'init':
        return { ok: true, me: Object.assign({}, me), kamoku: KAMOKU, zei: ZEI, anken, payees: payees.slice(), kmYen: KM_YEN, notice: '今月分は、月末までに送ってください', today,
                 items: items.filter(i => i.userId === me.userId).map(i => Object.assign({}, i)) };
      case 'read':
        return { ok: true, photoId: 'p' + (++seq), rows: SAMPLES[shot++ % SAMPLES.length].map(r => Object.assign({}, r)), readFailed: false };
      case 'send': {
        const made = req.rows.map(r => {
          need(r.anken && r.naiyo && (r.kind === '車' || (r.payee && r.amount > 0)));
          const o = mk({ userId: me.userId, who: me.name, date: r.date, kamoku: r.kamoku, anken: r.anken, payee: r.payee, naiyo: r.naiyo, zei: r.zei, amount: Number(r.amount), inv: r.inv || '', hasPhoto: !!r.photoId, kind: r.kind });
          if (r.kind === '車') { o.kmFrom = r.kmFrom; o.kmTo = r.kmTo; o.amount = Math.ceil(Math.round((r.kmTo - r.kmFrom) * KM_YEN * 1000) / 1000); o.kamoku = '旅費交通費'; o.payee = '自分の車'; o.zei = '10%'; me.lastKm = Math.max(me.lastKm, r.kmTo); }
          return o;
        });
        const added = [...new Set(made.map(m => m.payee).filter(p => p !== '自分の車' && !payees.includes(p)))];
        payees.push(...added); items.push(...made);
        return { ok: true, items: made.map(m => Object.assign({}, m)), addedPayees: added, payees: payees.slice(), lastKm: me.lastKm };
      }
      case 'cancel':
        req.ids.forEach(id => { const it = items.find(i => i.id === id); if (!it) throw new Error('no_item'); if (it.status === 'ok') throw new Error('already_ok'); if (it.kind === '車' && it.kmTo === me.lastKm) me.lastKm = it.kmFrom; });
        items = items.filter(i => !req.ids.includes(i.id));
        return { ok: true, ids: req.ids, lastKm: me.lastKm };
      case 'resend': {
        const it = items.find(i => i.id === req.id); if (!it) throw new Error('no_item'); if (it.status !== 'back') throw new Error('not_back');
        const r = req.row; need(r.anken && r.payee && r.naiyo && r.amount > 0);
        Object.assign(it, { date: r.date, kamoku: r.kamoku, anken: r.anken, payee: r.payee, naiyo: r.naiyo, zei: r.zei, amount: Number(r.amount), status: 'sent', reason: '' });
        if (!payees.includes(r.payee)) payees.push(r.payee);
        return { ok: true, item: Object.assign({}, it), payees: payees.slice() };
      }
      case 'photo': throw new Error('demo_no_photo');
      case 'k_list':
        return { ok: true, month: req.month, months: [ym], items: items.filter(i => i.date.slice(0, 7) === req.month).map(i => Object.assign({ dept: dept[i.userId] || '' }, i)) };
      case 'k_set': {
        const it = items.find(i => i.id === req.id); if (!it) throw new Error('no_item');
        it.status = req.status; it.reason = req.status === 'back' ? req.reason : '';
        return { ok: true, item: Object.assign({}, it) };
      }
      case 'k_sheet': throw new Error('demo_no_file');
    }
    throw new Error('unknown_action');
  };
})();
