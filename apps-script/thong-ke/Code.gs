/**
 * EYE VINA – Bộ thống kê khách truy cập eyevina.com
 * Ghi mỗi lượt xem trang vào Google Sheet và hiển thị trang báo cáo.
 *
 * CÀI ĐẶT (1 lần):
 *  1. Mở Sheet: https://docs.google.com/spreadsheets/d/1TwiRrANAPAOw3QQ4nhaM_3lRJ-0CRLSJR7Po2RugUkk
 *  2. Tiện ích mở rộng › Apps Script. Dán file này vào Code.gs.
 *     (Chỉ cần 1 file này – trang báo cáo đã nằm sẵn ở cuối file.)
 *  3. Đổi MAT_KHAU bên dưới thành mật khẩu riêng (dùng để xem báo cáo).
 *  4. Cài đặt dự án (⚙️) › Múi giờ: (GMT+07:00) Bangkok / Hà Nội.
 *  5. Triển khai › Tùy chọn triển khai mới › Loại: Ứng dụng web
 *     – Thực thi với tư cách: Tôi   – Người có quyền truy cập: Bất kỳ ai
 *     › Triển khai › cấp quyền › sao chép URL ứng dụng web (…/exec).
 *  6. Gửi URL đó để gắn vào web (biến STATS_ENDPOINT trong js/stats.js).
 *  Xem báo cáo: https://eyevina.com/thong-ke.html (không có dòng thông báo của Google)
 *  hoặc mở URL …/exec, nhập mật khẩu.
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
    if (d.action === 'stats') {                       // trang báo cáo trên eyevina.com/thong-ke.html gọi vào
      if (String(d.key || '').trim() !== String(MAT_KHAU).trim()) return out_({ ok: false, error: 'Sai mật khẩu' });
      return out_({ ok: true, data: stats_(String(d.from), String(d.to)) });
    }
    if (!d.p || d.bot) return out_({ ok: false });
    const now = new Date();
    sheet_().appendRow([
      now,
      "'" + Utilities.formatDate(now, TZ, 'yyyy-MM-dd'),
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
  let t;
  try { t = HtmlService.createHtmlOutputFromFile('Dashboard'); }   // nếu có file Dashboard.html riêng
  catch (e) { t = HtmlService.createHtmlOutput(DASHBOARD_HTML); }  // không có thì dùng bản dựng sẵn bên dưới
  return t
    .setTitle('Thống kê truy cập – eyevina.com')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Gọi từ Dashboard: from/to dạng yyyy-MM-dd (gồm cả 2 ngày). */
function getStats(key, from, to) {
  if (String(key).trim() !== String(MAT_KHAU).trim()) throw new Error('Sai mật khẩu');
  return JSON.stringify(stats_(from, to));
}
function stats_(from, to) {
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
    const t0 = r[0] && r[0].getTime ? r[0] : null;
    const day = t0 ? Utilities.formatDate(t0, TZ, 'yyyy-MM-dd') : ((r[1] && r[1].getTime) ? Utilities.formatDate(r[1], TZ, 'yyyy-MM-dd') : String(r[1]).slice(0, 10));
    if (t0) r[2] = Number(Utilities.formatDate(t0, TZ, 'H'));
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


/* ---------- Giao diện trang báo cáo (không cần sửa) ---------- */
const DASHBOARD_HTML = "<!DOCTYPE html>\n<html lang=\"vi\">\n<head>\n<base target=\"_top\">\n<meta charset=\"utf-8\">\n<style>\n:root{--red:#de1820;--ink:#222;--mut:#777;--line:#ececec;--bg:#f5f5f7}\n*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,\"Segoe UI\",Roboto,Arial,sans-serif;background:var(--bg);color:var(--ink);font-size:14px}\nheader{background:#222;color:#fff;padding:12px 16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap}\nheader b{font-size:17px;letter-spacing:.5px}header small{color:#bbb}\n.wrap{max-width:1180px;margin:0 auto;padding:14px}\n.bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:12px}\n.bar button{border:1px solid #ccc;background:#fff;border-radius:18px;padding:7px 13px;font:inherit;cursor:pointer}\n.bar button.on{background:var(--red);border-color:var(--red);color:#fff;font-weight:600}\n.custom{display:none;gap:6px;align-items:center;flex-wrap:wrap}.custom.show{display:flex}\n.custom input{border:1px solid #ccc;border-radius:8px;padding:6px 8px;font:inherit}\n.range{color:var(--mut);margin:0 0 12px}\n.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:12px}\n.kpi{background:#fff;border-radius:12px;padding:12px 14px;border:1px solid var(--line)}\n.kpi .l{color:var(--mut);font-size:12.5px}.kpi .n{font-size:26px;font-weight:700;margin-top:2px}\n.kpi .d{font-size:12px;margin-top:2px}.up{color:#1a8f3c}.down{color:var(--red)}.flat{color:var(--mut)}\n.card{background:#fff;border-radius:12px;border:1px solid var(--line);padding:12px 14px;margin-bottom:12px;min-width:0}\n.card h3{margin:0 0 10px;font-size:15px}\n.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}\n@media(max-width:820px){.grid2{grid-template-columns:minmax(0,1fr)}}\ntable{width:100%;border-collapse:collapse;font-size:13.5px}\nth,td{text-align:left;padding:6px 6px;border-bottom:1px solid var(--line);vertical-align:top}\nth{color:var(--mut);font-weight:600;font-size:12.5px}td.r,th.r{text-align:right;white-space:nowrap}\ntd a{color:#0a58ca;text-decoration:none;word-break:break-all}td a:hover{text-decoration:underline}\n.meter{height:6px;background:#f0f0f0;border-radius:3px;margin-top:3px}.meter i{display:block;height:6px;background:var(--red);border-radius:3px}\n.scroll{max-height:420px;overflow:auto}\nsvg text{font-size:11px;fill:#888}\n.login{max-width:340px;margin:60px auto;background:#fff;padding:20px;border-radius:12px;border:1px solid var(--line);text-align:center}\n.login input{width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;font:inherit;margin:10px 0}\n.login button,.btn{background:var(--red);color:#fff;border:0;border-radius:20px;padding:9px 18px;font:inherit;font-weight:600;cursor:pointer}\n.err{color:var(--red);min-height:18px}.load{opacity:.5;pointer-events:none}\n.tag{display:inline-block;background:#f2f2f2;border-radius:8px;padding:0 6px;font-size:11.5px;color:#555}\n.empty{color:var(--mut);padding:8px 0}.msg{margin:0 0 10px;color:#555;font-weight:600}.msg.err{color:var(--red);background:#fdecea;padding:8px 10px;border-radius:8px}\n</style>\n</head>\n<body>\n<header><b>EYEVINA · Thống kê truy cập</b><small>eyevina.com</small><span style=\"flex:1\"></span><button class=\"btn\" id=\"out\" style=\"display:none;background:#444;padding:6px 12px\">Đăng xuất</button></header>\n\n<div class=\"login\" id=\"login\">\n  <b>Nhập mật khẩu để xem thống kê</b>\n  <input type=\"password\" id=\"pw\" placeholder=\"Mật khẩu\" autocomplete=\"current-password\">\n  <div class=\"err\" id=\"lerr\"></div>\n  <button id=\"go\">Xem thống kê</button>\n</div>\n\n<div class=\"wrap\" id=\"app\" style=\"display:none\">\n  <div class=\"bar\" id=\"presets\">\n    <button data-p=\"today\">Hôm nay</button><button data-p=\"yesterday\">Hôm qua</button>\n    <button data-p=\"thisweek\">Tuần này</button><button data-p=\"lastweek\">Tuần trước</button>\n    <button data-p=\"thismonth\">Tháng này</button><button data-p=\"lastmonth\">Tháng trước</button>\n    <button data-p=\"thisyear\">Năm nay</button><button data-p=\"custom\">Tùy chọn</button>\n    <span class=\"custom\" id=\"custom\">Từ <input type=\"date\" id=\"f\"> đến <input type=\"date\" id=\"t\"> <button id=\"apply\" class=\"on\">Xem</button></span>\n  </div>\n  <p class=\"range\" id=\"range\"></p><p id=\"msg\" class=\"msg\"></p>\n  <div class=\"kpis\" id=\"kpis\"></div>\n  <div class=\"card\"><h3 id=\"chartTitle\">Lượt xem theo ngày</h3><div id=\"chart\"></div></div>\n  <div class=\"grid2\">\n    <div class=\"card\"><h3>Nguồn truy cập</h3><div id=\"sources\"></div></div>\n    <div class=\"card\"><h3>Kênh</h3><div id=\"channels\"></div></div>\n  </div>\n  <div class=\"card\"><h3>Trang khách đã xem</h3><div class=\"scroll\" id=\"pages\"></div></div>\n  <div class=\"grid2\">\n    <div class=\"card\"><h3>Trang vào đầu tiên</h3><div class=\"scroll\" id=\"landings\"></div></div>\n    <div class=\"card\"><h3>Trang giới thiệu (website dẫn khách đến)</h3><div class=\"scroll\" id=\"referrers\"></div></div>\n  </div>\n  <div class=\"grid2\">\n    <div class=\"card\"><h3>Thiết bị</h3><div id=\"devices\"></div></div>\n    <div class=\"card\"><h3>Chiến dịch (utm_campaign)</h3><div id=\"campaigns\"></div></div>\n  </div>\n  <div class=\"card\"><h3>Lượt truy cập gần đây <small style=\"color:#888;font-weight:400\">(tối đa 200)</small></h3><div class=\"scroll\" id=\"recent\"></div></div>\n</div>\n\n<script>\nvar SITE='https://eyevina.com', KEY='', cur='today';\ntry{KEY=localStorage.getItem('ev_stats_key')||''}catch(e){}\nvar $=function(id){return document.getElementById(id)};\nfunction esc(s){return String(s==null?'':s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]})}\nfunction ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}\nfunction vn(s){var p=s.split('-');return p[2]+'/'+p[1]+'/'+p[0]}\nfunction num(n){return Number(n||0).toLocaleString('vi-VN')}\nfunction vnNow(){var d=new Date();return new Date(d.getTime()+(d.getTimezoneOffset()+420)*6e4)}  // giờ Việt Nam\n\nfunction range(p){\n  var t=vnNow(),y=t.getFullYear(),m=t.getMonth(),d=t.getDate(),dow=(t.getDay()+6)%7,a,b;\n  var D=function(Y,M,X){return new Date(Y,M,X)};\n  switch(p){\n    case'today':a=b=D(y,m,d);break;\n    case'yesterday':a=b=D(y,m,d-1);break;\n    case'thisweek':a=D(y,m,d-dow);b=D(y,m,d);break;\n    case'lastweek':a=D(y,m,d-dow-7);b=D(y,m,d-dow-1);break;\n    case'thismonth':a=D(y,m,1);b=D(y,m,d);break;\n    case'lastmonth':a=D(y,m-1,1);b=D(y,m,0);break;\n    case'thisyear':a=D(y,0,1);b=D(y,m,d);break;\n  }\n  return[ymd(a),ymd(b)];\n}\nfunction load(from,to){\n  $('app').classList.add('load');\n  $('msg').textContent='Đang tải dữ liệu…';$('msg').className='msg';\n  google.script.run.withSuccessHandler(function(r){$('app').classList.remove('load');try{if(typeof r==='string')r=JSON.parse(r);render(r);$('msg').textContent=''}catch(x){$('msg').textContent='Lỗi hiển thị: '+x.message;$('msg').className='msg err'}})\n   .withFailureHandler(function(e){$('app').classList.remove('load');\n     var m=(e&&e.message)||String(e);if(/mật khẩu/i.test(m)){logout();$('lerr').textContent='Sai mật khẩu'}else{$('msg').textContent='Lỗi tải dữ liệu: '+m;$('msg').className='msg err'}})\n   .getStats(KEY,from,to);\n}\nfunction choose(p){\n  cur=p;[].forEach.call(document.querySelectorAll('#presets>button'),function(b){b.classList.toggle('on',b.dataset.p===p)});\n  $('custom').classList.toggle('show',p==='custom');\n  if(p==='custom'){if(!$('f').value){var r=range('thismonth');$('f').value=r[0];$('t').value=r[1]}return}\n  var r=range(p);load(r[0],r[1]);\n}\nfunction delta(a,b){if(!b)return a?'<span class=\"up\">mới</span>':'<span class=\"flat\">–</span>';var x=Math.round((a-b)/b*100);\n  return '<span class=\"'+(x>0?'up':x<0?'down':'flat')+'\">'+(x>0?'▲ ':x<0?'▼ ':'')+Math.abs(x)+'%</span> so với kỳ trước ('+num(b)+')'}\nfunction table(rows,cols,total){\n  if(!rows.length)return '<div class=\"empty\">Chưa có dữ liệu</div>';\n  var h='<table><tr>'+cols.map(function(c,i){return '<th'+(i?' class=\"r\"':'')+'>'+c+'</th>'}).join('')+'</tr>';\n  rows.forEach(function(r){var pct=total?Math.round(r[1]/total*100):0;\n    h+='<tr><td>'+esc(r[0])+(total?'<div class=\"meter\"><i style=\"width:'+pct+'%\"></i></div>':'')+'</td><td class=\"r\">'+num(r[1])+'</td>'+(total?'<td class=\"r\">'+pct+'%</td>':'')+'</tr>'});\n  return h+'</table>';\n}\nfunction link(p,t){return '<a href=\"'+SITE+esc(p)+'\" target=\"_blank\" rel=\"noopener\">'+esc(t||p)+'</a>'+(t?'<br><span class=\"tag\">'+esc(p)+'</span>':'')}\nfunction chart(r){\n  var keys=[],i;\n  if(r.single){for(i=0;i<24;i++)keys.push(String(i))}\n  else{var a=new Date(r.from+'T00:00:00'),b=new Date(r.to+'T00:00:00');for(var d=new Date(a);d<=b;d.setDate(d.getDate()+1))keys.push(ymd(d))}\n  var monthly=keys.length>62,agg={},order=[];\n  keys.forEach(function(k){var g=monthly?k.slice(0,7):k;if(!agg[g]){agg[g]=[0,0];order.push(g)}var s=r.series[k];if(s){agg[g][0]+=s[0];agg[g][1]+=s[1]}});\n  $('chartTitle').textContent=r.single?'Lượt xem theo giờ':monthly?'Lượt xem theo tháng':'Lượt xem theo ngày';\n  var W=Math.max($('chart').clientWidth||600,order.length*14),H=200,pad=28,max=1;order.forEach(function(g){max=Math.max(max,agg[g][0])});\n  var bw=(W-pad)/order.length,svg='<svg viewBox=\"0 0 '+W+' '+(H+34)+'\" width=\"'+W+'\" height=\"'+(H+34)+'\">';\n  [0,.5,1].forEach(function(f){var y=H-f*(H-10);svg+='<line x1=\"'+pad+'\" x2=\"'+W+'\" y1=\"'+y+'\" y2=\"'+y+'\" stroke=\"#eee\"/><text x=\"0\" y=\"'+(y+4)+'\">'+Math.round(max*f)+'</text>'});\n  order.forEach(function(g,j){var v=agg[g][0],h=v/max*(H-10),x=pad+j*bw;\n    svg+='<rect x=\"'+(x+bw*.15)+'\" y=\"'+(H-h)+'\" width=\"'+(bw*.7)+'\" height=\"'+h+'\" fill=\"#de1820\" rx=\"2\"><title>'+(r.single?g+'h':monthly?g:vn(g))+': '+v+' lượt xem, '+agg[g][1]+' khách</title></rect>';\n    var lab=r.single?g:monthly?g.slice(5)+'/'+g.slice(2,4):g.slice(8)+'/'+g.slice(5,7);\n    if(order.length<=31||j%Math.ceil(order.length/31)===0)svg+='<text x=\"'+(x+bw/2)+'\" y=\"'+(H+14)+'\" text-anchor=\"middle\">'+lab+'</text>'});\n  $('chart').innerHTML='<div style=\"overflow-x:auto\">'+svg+'</svg></div>';\n}\nfunction render(r){\n  $('range').textContent=(r.single?'Ngày '+vn(r.from):'Từ '+vn(r.from)+' đến '+vn(r.to))+' · cập nhật '+new Date().toLocaleTimeString('vi-VN');\n  var T=r.total,P=r.prev;\n  $('kpis').innerHTML=[\n    ['Khách truy cập',T.visitors,P.visitors],['Lượt truy cập (phiên)',T.sessions,P.sessions],['Lượt xem trang',T.views,P.views]\n  ].map(function(k){return '<div class=\"kpi\"><div class=\"l\">'+k[0]+'</div><div class=\"n\">'+num(k[1])+'</div><div class=\"d\">'+delta(k[1],k[2])+'</div></div>'}).join('')+\n  '<div class=\"kpi\"><div class=\"l\">Khách mới</div><div class=\"n\">'+num(T.newVisitors)+'</div><div class=\"d flat\">'+(T.visitors?Math.round(T.newVisitors/T.visitors*100):0)+'% tổng khách</div></div>'+\n  '<div class=\"kpi\"><div class=\"l\">Trang / lượt truy cập</div><div class=\"n\">'+String(T.ppv).replace('.',',')+'</div><div class=\"d flat\">Thoát ngay: '+T.bounce+'%</div></div>';\n  chart(r);\n  $('sources').innerHTML=table(r.sources,['Nguồn','Lượt','%'],T.sessions);\n  $('channels').innerHTML=table(r.channels,['Kênh','Lượt','%'],T.sessions);\n  $('devices').innerHTML=table(r.devices,['Thiết bị','Lượt','%'],T.sessions);\n  $('campaigns').innerHTML=table(r.campaigns,['Chiến dịch','Lượt'],0);\n  $('referrers').innerHTML=table(r.referrers,['Website','Lượt','%'],T.sessions);\n  $('landings').innerHTML=r.landings.length?'<table><tr><th>Trang</th><th class=\"r\">Lượt vào</th></tr>'+r.landings.map(function(x){return '<tr><td>'+link(x[0])+'</td><td class=\"r\">'+num(x[1])+'</td></tr>'}).join('')+'</table>':'<div class=\"empty\">Chưa có dữ liệu</div>';\n  $('pages').innerHTML=r.pages.length?'<table><tr><th>Trang</th><th class=\"r\">Lượt xem</th><th class=\"r\">Khách</th></tr>'+r.pages.map(function(x){return '<tr><td>'+link(x[0],x[1])+'</td><td class=\"r\">'+num(x[2])+'</td><td class=\"r\">'+num(x[3])+'</td></tr>'}).join('')+'</table>':'<div class=\"empty\">Chưa có dữ liệu</div>';\n  $('recent').innerHTML=r.recent.length?'<table><tr><th>Lúc</th><th>Nguồn</th><th>Trang</th><th>Thiết bị</th></tr>'+r.recent.map(function(x){return '<tr><td style=\"white-space:nowrap\">'+esc(x[0])+'</td><td>'+esc(x[1])+(x[5]?' <span class=\"tag\">mới</span>':'')+'</td><td>'+link(x[2],x[3])+'</td><td>'+esc(x[4])+'</td></tr>'}).join('')+'</table>':'<div class=\"empty\">Chưa có dữ liệu</div>';\n}\nfunction start(){$('login').style.display='none';$('app').style.display='';$('out').style.display='';choose('today')}\nfunction logout(){KEY='';try{localStorage.removeItem('ev_stats_key')}catch(e){}$('app').style.display='none';$('out').style.display='none';$('login').style.display=''}\n$('go').onclick=function(){KEY=$('pw').value.trim();if(!KEY)return;try{localStorage.setItem('ev_stats_key',KEY)}catch(e){}$('lerr').textContent='';start()};\n$('pw').onkeydown=function(e){if(e.key==='Enter')$('go').click()};\n$('out').onclick=logout;\n[].forEach.call(document.querySelectorAll('#presets>button'),function(b){b.onclick=function(){choose(b.dataset.p)}});\n$('apply').onclick=function(){var f=$('f').value,t=$('t').value;if(!f||!t)return;if(f>t){var x=f;f=t;t=x}load(f,t)};\nif(KEY)start();\n</script>\n</body>\n</html>\n";
