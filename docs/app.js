'use strict';
{
  const DEFAULT_CATS = ['Nhập hàng', 'Tiền thuê mặt bằng', 'Lương nhân viên', 'Điện', 'Nước', 'Internet / Điện thoại',
    'Vận chuyển', 'Quảng cáo / Marketing', 'Sửa chữa / Bảo trì', 'Văn phòng phẩm', 'Thuế / Phí', 'Ăn uống', 'Khác'];
  const DEFAULT_PAYS = ['Tiền mặt', 'Chuyển khoản', 'Thẻ', 'Ví điện tử'];

  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const vnd = n => Number(n || 0).toLocaleString('vi-VN') + ' đ';
  const p2 = n => String(n).padStart(2, '0');
  const digits = v => String(v).replace(/\D/g, '');
  const localDate = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

  const store = {
    get(k, def) { try { const v = localStorage.getItem('7s_' + k); return v == null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem('7s_' + k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } }
  };

  const DEFAULT_URL = 'https://script.google.com/macros/s/AKfycbx7vN759TksM2vK2YPAxMCVxgt3Uromd6XZOUQx9MIl8oc1oKJHmQ4C97bB6_OBNOZxqQ/exec';
  let cfg = store.get('cfg', null) || { url: DEFAULT_URL };
  if (!cfg.url) cfg = { url: DEFAULT_URL };

  /* ---------- API ---------- */
  class NetErr extends Error {}
  async function api(action, payload = {}) {
    if (!cfg.url) throw new Error('Chưa kết nối Google Sheet.');
    let res;
    try {
      res = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, ...payload }),
        redirect: 'follow'
      });
    } catch (e) { throw new NetErr('Không có mạng hoặc không gọi được máy chủ.'); }
    let j;
    try { j = await res.json(); } catch (e) { throw new Error('Phản hồi không hợp lệ — kiểm tra URL Apps Script và quyền truy cập "Bất kỳ ai".'); }
    if (!j.ok) throw new Error(j.error || 'Lỗi không xác định.');
    return j;
  }

  /* ---------- Form ---------- */
  function fillSelect(el, items, placeholder) {
    el.innerHTML = (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') + items.map(c => `<option>${esc(c)}</option>`).join('');
  }
  function setOptions(o) {
    const cat = $('cat').value, pay = $('pay').value;
    fillSelect($('cat'), o.categories, 'Chọn danh mục');
    fillSelect($('pay'), o.paymentMethods);
    if (cat) $('cat').value = cat;
    if (pay) $('pay').value = pay;
  }
  setOptions(store.get('options', { categories: DEFAULT_CATS, paymentMethods: DEFAULT_PAYS }));

  const today = localDate(new Date());
  $('date').value = today;
  $('month').value = today.slice(0, 7);
  $('who').value = store.get('who', '');

  $('amount').addEventListener('input', e => {
    const d = digits(e.target.value);
    e.target.value = d ? Number(d).toLocaleString('vi-VN') : '';
  });
  $('chips').innerHTML = [10000, 50000, 100000, 500000, 1000000]
    .map(v => `<button type="button" data-v="${v}">+${v.toLocaleString('vi-VN')}</button>`).join('');
  $('chips').addEventListener('click', e => {
    const v = e.target.dataset.v; if (!v) return;
    $('amount').value = ((Number(digits($('amount').value)) || 0) + Number(v)).toLocaleString('vi-VN');
  });

  function msg(t, c) { $('msg').textContent = t; $('msg').className = 'msg ' + (c || ''); }

  /* ---------- Hàng chờ ngoại tuyến ---------- */
  const queue = () => store.get('queue', []);
  function renderQueue() {
    const q = queue();
    $('queue').hidden = !q.length;
    $('queue').textContent = q.length ? `${q.length} khoản đang chờ gửi (${vnd(q.reduce((s, x) => s + x.amount, 0))}). Sẽ tự gửi khi có mạng.` : '';
  }
  let syncing = false;
  async function syncQueue() {
    if (syncing || !cfg.url || !navigator.onLine) return;
    syncing = true;
    let sent = 0;
    try {
      for (const item of queue()) {
        await api('add', { data: item });
        store.set('queue', queue().filter(x => x.id !== item.id));
        sent++;
      }
    } catch (e) {
      if (!(e instanceof NetErr)) msg('Không gửi được khoản đang chờ: ' + e.message, 'err');
    } finally {
      syncing = false;
      renderQueue();
      if (sent) { msg(`Đã gửi ${sent} khoản đang chờ.`, 'ok'); load(); }
    }
  }

  function newId() {
    const t = new Date();
    return 'CP' + String(t.getFullYear()).slice(2) + p2(t.getMonth() + 1) + p2(t.getDate()) +
      p2(t.getHours()) + p2(t.getMinutes()) + p2(t.getSeconds()) + Math.random().toString(36).slice(2, 6);
  }

  $('f').addEventListener('submit', async e => {
    e.preventDefault();
    const amount = Number(digits($('amount').value));
    if (!amount) return msg('Vui lòng nhập số tiền.', 'err');
    if (!$('desc').value.trim()) return msg('Vui lòng nhập nội dung.', 'err');
    if (!$('cat').value) return msg('Vui lòng chọn danh mục.', 'err');
    if (!cfg.url) { showSetup(true); return; }
    const data = {
      id: newId(), date: $('date').value, category: $('cat').value, description: $('desc').value.trim(),
      amount, payment: $('pay').value, enteredBy: $('who').value.trim(), note: $('note').value.trim()
    };
    store.set('who', data.enteredBy);
    const done = () => { $('amount').value = ''; $('desc').value = ''; $('note').value = ''; $('amount').focus(); };

    if (!navigator.onLine) {
      store.set('queue', [...queue(), data]); renderQueue(); done();
      return msg('Đang ngoại tuyến — đã lưu tạm, sẽ tự gửi khi có mạng.', 'ok');
    }
    $('save').disabled = true; msg('Đang lưu…');
    try {
      await api('add', { data });
      msg(`Đã lưu ${vnd(amount)} — ${data.description}`, 'ok'); done();
      $('month').value = data.date.slice(0, 7);
      load();
    } catch (err) {
      if (err instanceof NetErr) {
        // Mã khoản chi được gửi kèm nên gửi lại sẽ không bị trùng.
        store.set('queue', [...queue(), data]); renderQueue(); done();
        msg('Mạng chập chờn — đã lưu tạm, sẽ tự gửi lại.', 'ok');
      } else msg('Lỗi: ' + err.message, 'err');
    } finally { $('save').disabled = false; }
  });

  /* ---------- Danh sách ---------- */
  function render(r, mo) {
    $('total').textContent = vnd(r.total);
    const cats = Object.entries(r.byCategory || {}).sort((a, b) => b[1] - a[1]);
    const max = cats.length ? cats[0][1] : 1;
    $('cats').innerHTML = cats.map(([k, v]) =>
      `<div class="cat"><div><span>${esc(k)}</span><b>${vnd(v)}</b></div><i style="width:${Math.max(2, v / max * 100)}%"></i></div>`).join('');
    $('list').innerHTML = r.items.length ? r.items.map(it => {
      const [y, m, d] = String(it.date).split('-');
      return `<div class="item"><div><b>${esc(it.description)}</b><small>${esc(d)}/${esc(m)}/${esc(y)} · ${esc(it.category)} · ${esc(it.payment)}${it.enteredBy ? ' · ' + esc(it.enteredBy) : ''}${it.note ? ' · ' + esc(it.note) : ''}</small></div>
        <div class="r"><b>${vnd(it.amount)}</b><button class="del" data-id="${esc(it.id)}" data-label="${esc(it.description + ' — ' + vnd(it.amount))}">Xoá</button></div></div>`;
    }).join('') : `<div class="empty">Chưa có khoản chi nào trong tháng ${esc(mo.slice(5))}/${esc(mo.slice(0, 4))}.</div>`;
  }

  let loadSeq = 0;
  async function load() {
    const mo = $('month').value, seq = ++loadSeq;
    const cached = store.get('list_' + mo, null);
    if (cached) { render(cached.data, mo); $('fresh').textContent = 'Dữ liệu lúc ' + new Date(cached.at).toLocaleString('vi-VN'); }
    else { $('list').innerHTML = '<div class="empty">Đang tải…</div>'; $('cats').innerHTML = ''; $('total').textContent = '–'; }
    if (!cfg.url) { $('list').innerHTML = '<div class="empty">Chưa kết nối Google Sheet — bấm ⚙ để cài đặt.</div>'; return; }
    try {
      const j = await api('list', { month: mo });
      if (seq !== loadSeq) return;
      store.set('list_' + mo, { at: Date.now(), data: j.data });
      render(j.data, mo);
      $('fresh').textContent = 'Cập nhật lúc ' + new Date().toLocaleTimeString('vi-VN');
    } catch (err) {
      if (seq !== loadSeq) return;
      if (cached) $('fresh').textContent += ' — không cập nhật được: ' + err.message;
      else $('list').innerHTML = `<div class="empty" style="color:var(--err)">${esc(err.message)}</div>`;
    }
  }
  $('month').addEventListener('change', load);
  $('reload').addEventListener('click', () => { syncQueue(); load(); });

  /* ---------- Xoá ---------- */
  let pendingDel = null;
  $('list').addEventListener('click', e => {
    const b = e.target.closest('.del'); if (!b) return;
    pendingDel = b; $('dlgText').textContent = 'Xoá khoản: ' + b.dataset.label + '?';
    $('dlg').hidden = false; $('no').focus();
  });
  $('no').addEventListener('click', () => { $('dlg').hidden = true; pendingDel = null; });
  $('yes').addEventListener('click', async () => {
    const b = pendingDel; $('dlg').hidden = true; pendingDel = null; if (!b) return;
    b.disabled = true; b.textContent = 'Đang xoá…';
    try { await api('delete', { id: b.dataset.id }); load(); }
    catch (err) { msg('Không xoá được: ' + err.message, 'err'); b.disabled = false; b.textContent = 'Xoá'; }
  });

  /* ---------- Cài đặt ---------- */
  function showSetup(on) {
    $('setup').hidden = !on; $('app').hidden = on;
    $('cancelSetup').hidden = !cfg.url;
    if (on) { $('apiUrl').value = cfg.url; $('setupMsg').textContent = ''; $('apiUrl').focus(); }
  }
  $('openSettings').addEventListener('click', () => showSetup($('setup').hidden));
  $('cancelSetup').addEventListener('click', () => showSetup(false));
  $('setupForm').addEventListener('submit', async e => {
    e.preventDefault();
    const url = $('apiUrl').value.trim();
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) {
      $('setupMsg').className = 'msg err'; $('setupMsg').textContent = 'URL phải là địa chỉ script.google.com…/exec'; return;
    }
    const old = cfg; cfg = { url };
    $('setupMsg').className = 'msg'; $('setupMsg').textContent = 'Đang kiểm tra…';
    try {
      const j = await api('config');
      store.set('cfg', cfg); store.set('options', j.data); setOptions(j.data);
      showSetup(false); msg('Đã kết nối Google Sheet.', 'ok'); syncQueue(); load();
    } catch (err) {
      cfg = old; $('setupMsg').className = 'msg err'; $('setupMsg').textContent = err.message;
    }
  });

  /* ---------- Trạng thái mạng ---------- */
  const net = () => { $('net').hidden = navigator.onLine; if (navigator.onLine) syncQueue(); };
  window.addEventListener('online', net); window.addEventListener('offline', net);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  renderQueue(); net();
  if (!cfg.url) showSetup(true);
  else {
    load();
    api('config').then(j => { store.set('options', j.data); setOptions(j.data); }).catch(() => {});
  }
}
