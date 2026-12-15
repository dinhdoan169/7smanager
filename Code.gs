/**
 * 7S Manager – Ứng dụng nhập chi phí cửa hàng
 * Lưu trữ: Google Sheet "Chi phí cửa hàng 7S"
 */

const SPREADSHEET_ID = '1GO98trleaxFv5QMxmBMrMg3IQFa9qsfMMkV7LQba_IM';
const SHEET_NAME = 'Sheet1';
const HEADERS = ['Mã', 'Ngày', 'Danh mục', 'Nội dung', 'Số tiền', 'Thanh toán', 'Người nhập', 'Ghi chú', 'Thời gian tạo'];
const TZ = 'Asia/Ho_Chi_Minh';

const CATEGORIES = [
  'Nhập hàng', 'Tiền thuê mặt bằng', 'Lương nhân viên', 'Điện', 'Nước', 'Internet / Điện thoại',
  'Vận chuyển', 'Quảng cáo / Marketing', 'Sửa chữa / Bảo trì', 'Văn phòng phẩm',
  'Thuế / Phí', 'Ăn uống', 'Khác'
];
const PAYMENT_METHODS = ['Tiền mặt', 'Chuyển khoản', 'Thẻ', 'Ví điện tử'];

/**
 * Mã PIN dùng cho app PWA (GitHub Pages). BẮT BUỘC đổi thành mã riêng của bạn
 * trước khi triển khai. Để trống = tắt API cho PWA.
 */
const API_KEY = '';

/* ---------------- API JSON cho PWA ---------------- */

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function api_(p) {
  try {
    if (!API_KEY) throw new Error('Chưa đặt API_KEY trong Code.gs.');
    if (String(p.key || '') !== API_KEY) throw new Error('Sai mã PIN.');
    switch (p.action) {
      case 'config': return json_({ ok: true, data: getConfig() });
      case 'list':   return json_({ ok: true, data: getExpenses(p.month) });
      case 'add':    return json_(addExpense(p.data || {}));
      case 'addMany':
        return json_({ ok: true, ids: (p.items || []).map(function (it) { return addExpense(it).id; }) });
      case 'delete': return json_(deleteExpense(p.id));
      default: throw new Error('Hành động không hợp lệ.');
    }
  } catch (err) {
    return json_({ ok: false, error: err.message });
  }
}

/** POST body: JSON {key, action, data|items|id|month} (gửi dạng text/plain để tránh CORS preflight). */
function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'Dữ liệu không hợp lệ.' }); }
  return api_(p);
}

function doGet(e) {
  if (e && e.parameter && e.parameter.action) return api_(e.parameter);
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('7S – Nhập chi phí')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0 || sh.getRange(1, 1).getValue() !== HEADERS[0]) {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function getConfig() {
  return { categories: CATEGORIES, paymentMethods: PAYMENT_METHODS };
}

/** Thêm một khoản chi. data = {date:'yyyy-MM-dd', category, description, amount, payment, enteredBy, note} */
function addExpense(data) {
  const amount = Number(String(data.amount).replace(/[^\d]/g, ''));
  if (!data.date) throw new Error('Vui lòng chọn ngày.');
  if (!data.category) throw new Error('Vui lòng chọn danh mục.');
  if (!data.description || !String(data.description).trim()) throw new Error('Vui lòng nhập nội dung.');
  if (!amount || amount <= 0) throw new Error('Số tiền không hợp lệ.');

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getSheet_();
    // PWA gửi sẵn mã (để đồng bộ offline không bị trùng): nếu mã đã có thì bỏ qua.
    let id = /^CP[\w-]{6,40}$/.test(String(data.id || '')) ? String(data.id) : '';
    if (id && sh.getLastRow() > 1 &&
        sh.getRange(2, 1, sh.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).findNext()) {
      return { ok: true, id: id, duplicate: true };
    }
    if (!id) id = 'CP' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') +
               Math.floor(Math.random() * 90 + 10);
    const [y, m, d] = data.date.split('-').map(Number);
    const row = [
      id,
      new Date(y, m - 1, d),
      data.category,
      String(data.description).trim(),
      amount,
      data.payment || '',
      String(data.enteredBy || '').trim(),
      String(data.note || '').trim(),
      new Date()
    ];
    sh.appendRow(row);
    const r = sh.getLastRow();
    sh.getRange(r, 2).setNumberFormat('dd/MM/yyyy');
    sh.getRange(r, 5).setNumberFormat('#,##0');
    sh.getRange(r, 9).setNumberFormat('dd/MM/yyyy HH:mm:ss');
    return { ok: true, id: id };
  } finally {
    lock.releaseLock();
  }
}

/** Danh sách chi phí trong tháng (month = 'yyyy-MM'), kèm tổng theo danh mục. */
function getExpenses(month) {
  const sh = getSheet_();
  const last = sh.getLastRow();
  const items = [];
  if (last > 1) {
    const values = sh.getRange(2, 1, last - 1, HEADERS.length).getValues();
    values.forEach(function (v) {
      if (!v[0]) return;
      const dateStr = v[1] instanceof Date ? Utilities.formatDate(v[1], TZ, 'yyyy-MM-dd') : String(v[1]);
      if (month && dateStr.slice(0, 7) !== month) return;
      items.push({
        id: String(v[0]), date: dateStr, category: v[2], description: v[3],
        amount: Number(v[4]) || 0, payment: v[5], enteredBy: v[6], note: v[7]
      });
    });
  }
  items.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1); });
  const byCategory = {};
  let total = 0;
  items.forEach(function (it) {
    total += it.amount;
    byCategory[it.category] = (byCategory[it.category] || 0) + it.amount;
  });
  return { items: items, total: total, byCategory: byCategory };
}

/** Xoá một khoản chi theo mã. */
function deleteExpense(id) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getSheet_();
    const last = sh.getLastRow();
    if (last < 2) throw new Error('Không tìm thấy khoản chi.');
    const ids = sh.getRange(2, 1, last - 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === String(id)) {
        sh.deleteRow(i + 2);
        return { ok: true };
      }
    }
    throw new Error('Không tìm thấy khoản chi.');
  } finally {
    lock.releaseLock();
  }
}
