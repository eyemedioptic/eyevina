/**
 * EYE VINA – Bộ thống kê khách truy cập eyevina.com
 * Ghi mỗi lượt xem trang vào Google Sheet và hiển thị trang báo cáo.
 *
 * CÀI ĐẶT (1 lần):
 *  1. Mở Sheet: https://docs.google.com/spreadsheets/d/1TwiRrANAPAOw3QQ4nhaM_3lRJ-0CRLSJR7Po2RugUkk
 *  2. Tiện ích mở rộng › Apps Script. Dán file này vào Code.gs.
 *     Bấm + › HTML, đặt tên "Dashboard", dán nội dung Dashboard.html.
 *  3. Đổi MAT_KHAU bên dưới thành mật khẩu riêng (dùng để xem báo cáo).
 *  4. Cài đặt dự án (⚙️) › Múi giờ: (GMT+07:00) Bangkok / Hà Nội.
 *  5. Triển khai › Tùy chọn triển khai mới › Loại: Ứng dụng web
 *     – Thực thi với tư cách: Tôi   – Người có quyền truy cập: Bất kỳ ai
 *     › Triển khai › cấp quyền › sao chép URL ứng dụng web (…/exec).
 *  6. Gửi URL đó để gắn vào web (biến STATS_ENDPOINT trong js/stats.js).
 *  Xem báo cáo: mở URL …/exec trên trình duyệt, nhập mật khẩu.
 *  Sửa code sau này: Triển khai › Quản lý triển khai › ✏️ › Phiên bản mới (giữ nguyên URL).
 */

const SHEET_ID   = '1TwiRrANAPAOw3QQ4nhaM_3lRJ-0CRLSJR7Po2RugUkk';
const SHEET_NAME = 'Truy cập';
const MAT_KHAU   = 'DOI-MAT-KHAU-O-DAY';   // ← đổi trước khi triển khai
const TZ         = 'Asia/Ho_Chi_Minh';
const HEAD = ['Thời gian','Ngày','Giờ','Mã khách','Mã phiên','Khách mới','Trang','Tiêu đề',
              'Nguồn','Kênh','Trang giới thiệu (referrer)','Chiến dịch (utm)','Thiết bị','Màn hình','Trang thứ (trong phiên)'];

function sheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME, 0);
    sh.appendRow(HEAD);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#de1820').setFontColor('#fff');
    sh.setColumnWidth(7, 320); sh.setColumnWidth(8, 260); sh.setColumnWidth(11, 260);
  }
  return sh;
}
const cut_ = (v, n) => String(v == null ? '' : v).slice(0, n);

/* ---------- Ghi lượt xem (web gửi lên) ---------- */
function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!d.p || d.bot) return out_({ ok: false });
    const now = new Date();
    sheet_().appendRow([
      now,
      Utilities.formatDate(now, TZ, 'yyyy-MM-dd'),
      Number(Utilities.formatDate(now, TZ, 'H')),
      cut_(d.v, 24), cut_(d.s, 24), d.n ? 1 : 0,
      cut_(d.p, 300), cut_(d.t, 200),
      cut_(d.src, 60), cut_(d.ch, 40), cut_(d.r, 300), cut_(d.c, 120),
      cut_(d.dev, 20), cut_(d.sc, 20), Number(d.i) || 1
    ]);
    return out_({ ok: true });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Trang báo cáo ---------- */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Dashboard')
    .setTitle('Thống kê truy cập – eyevina.com')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Gọi từ Dashboard: from/to dạng yyyy-MM-dd (gồm cả 2 ngày). */
function getStats(key, from, to) {
  if (key !== MAT_KHAU) throw new Error('Sai mật khẩu');
  const days = (Date.parse(to) - Date.parse(from)) / 864e5 + 1;
  const pf = Utilities.formatDate(new Date(Date.parse(from) - days * 864e5), 'UTC', 'yyyy-MM-dd');
  const pt = Utilities.formatDate(new Date(Date.parse(from) - 864e5), 'UTC', 'yyyy-MM-dd');

  const sh = sheet_(), last = sh.getLastRow();
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, HEAD.length).getValues() : [];
  const R = { from, to, single: from === to, total: blank_(), prev: blank_(),
              series: {}, sources: {}, channels: {}, pages: {}, landings: {}, devices: {}, referrers: {}, campaigns: {}, recent: [] };
  const vis = new Set(), ses = new Set(), newV = new Set(), pvis = new Set(), pses = new Set();
  const sesSrc = {}, sesPages = {};

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const day = (r[1] && r[1].getTime) ? Utilities.formatDate(r[1], TZ, 'yyyy-MM-dd') : String(r[1]);
    if (day >= pf && day <= pt) { R.prev.views++; pvis.add(r[3]); pses.add(r[4]); continue; }
    if (day < from || day > to) continue;
    const [ts, , hour, v, s, isNew, page, title, src, ch, ref, camp, dev] = r;
    R.total.views++; vis.add(v); ses.add(s); if (isNew) newV.add(v);
    const k = R.single ? String(hour) : day;
    const b = R.series[k] || (R.series[k] = { views: 0, v: new Set() }); b.views++; b.v.add(v);
    const pg = R.pages[page] || (R.pages[page] = { title: title, views: 0, v: new Set() }); pg.views++; pg.v.add(v); if (title) pg.title = title;
    sesPages[s] = (sesPages[s] || 0) + 1;
    if (!sesSrc[s]) {                                  // trang đầu của phiên → nguồn + trang vào
      sesSrc[s] = 1;
      add_(R.sources, src || 'Trực tiếp'); add_(R.channels, ch || 'Trực tiếp'); add_(R.devices, dev || 'Khác');
      add_(R.landings, page);
      if (ref) add_(R.referrers, hostOf_(ref));
      if (camp) add_(R.campaigns, camp);
    }
    R.recent.push([(ts && ts.getTime) ? Utilities.formatDate(ts, TZ, 'dd/MM HH:mm') : String(ts), src || 'Trực tiếp', page, title, dev, isNew ? 1 : 0]);
  }
  R.total.visitors = vis.size; R.total.sessions = ses.size; R.total.newVisitors = newV.size;
  R.total.bounce = ses.size ? Math.round(100 * Object.keys(sesPages).filter(x => sesPages[x] === 1).length / ses.size) : 0;
  R.total.ppv = ses.size ? +(R.total.views / ses.size).toFixed(2) : 0;
  R.prev.visitors = pvis.size; R.prev.sessions = pses.size;
  Object.keys(R.series).forEach(k => { R.series[k] = [R.series[k].views, R.series[k].v.size]; });
  R.pages = Object.keys(R.pages).map(p => [p, R.pages[p].title, R.pages[p].views, R.pages[p].v.size]).sort((a, b) => b[2] - a[2]).slice(0, 100);
  ['sources','channels','landings','devices','referrers','campaigns'].forEach(n => {
    R[n] = Object.keys(R[n]).map(x => [x, R[n][x]]).sort((a, b) => b[1] - a[1]).slice(0, 50);
  });
  R.recent = R.recent.slice(-200).reverse();
  return R;
}
function blank_() { return { views: 0, visitors: 0, sessions: 0, newVisitors: 0 }; }
function add_(o, k) { o[k] = (o[k] || 0) + 1; }
function hostOf_(u) { const m = String(u).match(/^https?:\/\/([^\/?#]+)/i); return m ? m[1].replace(/^www\./, '') : String(u).slice(0, 60); }

/** Chạy thử 1 lần trong trình soạn thảo để cấp quyền và tạo tab "Truy cập". */
function caiDat() { sheet_(); Logger.log('Đã sẵn sàng tab "%s"', SHEET_NAME); }
