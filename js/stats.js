/* EYE VINA – đo lượt truy cập (gửi về Google Sheet qua Apps Script).
   Không thu thập tên, số điện thoại hay IP. Tắt đo trên máy của mình: mở eyevina.com/?notrack=1 (bật lại: ?notrack=0). */
(function(){
'use strict';
var STATS_ENDPOINT='https://script.google.com/macros/s/AKfycbxTgxZk3IvGcR2mNrN2-H0xThJ_K7J8im2hn0Zlg46aNKXEXyOfP5LSZ7r1etRogrnY2g/exec';   // URL ứng dụng web Apps Script (…/exec)
if(!STATS_ENDPOINT)return;
try{
  var L=window.localStorage,S=window.sessionStorage,q=new URLSearchParams(location.search);
  if(q.get('notrack')==='1')L.setItem('ev_notrack','1');
  if(q.get('notrack')==='0')L.removeItem('ev_notrack');
  if(L.getItem('ev_notrack')||navigator.webdriver||/bot|crawl|spider|slurp|lighthouse|headless/i.test(navigator.userAgent))return;
  if(!/eyevina\.com$/.test(location.hostname))return;
}catch(e){return}

function rid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
var isNew=0,v=L.getItem('ev_vid');
if(!v){v=rid();L.setItem('ev_vid',v);isNew=1}

/* phiên: 30 phút không hoạt động thì tính phiên mới */
var now=Date.now(),s=S.getItem('ev_sid'),last=+S.getItem('ev_last')||0,idx=+S.getItem('ev_idx')||0;
var ref=document.referrer||'',refHost='';
try{refHost=ref?new URL(ref).hostname.replace(/^www\./,''):''}catch(e){}
var internal=/(^|\.)eyevina\.com$/.test(refHost);
if(!s||now-last>18e5||(!internal&&(refHost||q.get('utm_source')||q.get('gclid')||q.get('fbclid')))){
  s=rid();idx=0;S.setItem('ev_sid',s);
  var src=source(),camp=q.get('utm_campaign')||'';
  S.setItem('ev_src',src[0]);S.setItem('ev_ch',src[1]);S.setItem('ev_ref',internal?'':ref);S.setItem('ev_camp',camp);
}
idx++;S.setItem('ev_idx',idx);S.setItem('ev_last',now);

function source(){
  var u=(q.get('utm_source')||'').toLowerCase(),m=(q.get('utm_medium')||'').toLowerCase();
  if(q.get('gclid')||q.get('gbraid')||q.get('wbraid'))return['Google Ads','Quảng cáo'];
  if(q.get('fbclid')&&/ads|cpc|paid/.test(m))return['Facebook Ads','Quảng cáo'];
  if(u){
    var name=/face|fb|meta/.test(u)?'Facebook':/insta|ig/.test(u)?'Instagram':/zalo/.test(u)?'Zalo':/tiktok/.test(u)?'TikTok':/google/.test(u)?'Google':/youtube|yt/.test(u)?'YouTube':q.get('utm_source');
    return[name+(/cpc|ads|paid|ppc/.test(m)?' Ads':''),/cpc|ads|paid|ppc/.test(m)?'Quảng cáo':/email/.test(m)?'Email':'Chiến dịch'];
  }
  if(q.get('fbclid'))return['Facebook','Mạng xã hội'];
  if(!refHost||internal)return['Trực tiếp','Trực tiếp'];
  var h=refHost;
  if(/(^|\.)google\./.test(h))return['Google','Tìm kiếm'];
  if(/bing\.com$|coccoc\.com$|yahoo\.|duckduckgo|yandex|baidu/.test(h))return[h.indexOf('coccoc')>-1?'Cốc Cốc':h.indexOf('bing')>-1?'Bing':h.split('.')[0],'Tìm kiếm'];
  if(/facebook\.com$|fb\.com$|fb\.me$/.test(h))return['Facebook','Mạng xã hội'];
  if(/messenger\.com$/.test(h))return['Messenger','Mạng xã hội'];
  if(/instagram\.com$/.test(h))return['Instagram','Mạng xã hội'];
  if(/zalo\.(me|vn)$|zaloapp\.com$/.test(h))return['Zalo','Mạng xã hội'];
  if(/tiktok\.com$/.test(h))return['TikTok','Mạng xã hội'];
  if(/youtube\.com$|youtu\.be$/.test(h))return['YouTube','Mạng xã hội'];
  if(/t\.co$|twitter\.com$|x\.com$|threads\.net$|linkedin\.com$|pinterest\./.test(h))return[h,'Mạng xã hội'];
  if(/chatgpt\.com$|openai\.com$|perplexity\.ai$|claude\.ai$|gemini\.google/.test(h))return[h,'Trợ lý AI'];
  return[h,'Trang giới thiệu'];
}
var dev=/ipad|tablet/i.test(navigator.userAgent)?'Máy tính bảng':/mobi|android|iphone/i.test(navigator.userAgent)?'Điện thoại':'Máy tính';
var data={v:v,s:s,n:isNew,p:location.pathname+(location.search.replace(/[?&](fbclid|gclid|gbraid|wbraid|notrack)=[^&]*/g,'').replace(/^&/,'?')),
  t:document.title,src:S.getItem('ev_src'),ch:S.getItem('ev_ch'),r:S.getItem('ev_ref'),c:S.getItem('ev_camp'),
  dev:dev,sc:screen.width+'x'+screen.height,i:idx};
var body=JSON.stringify(data);
try{
  if(!(navigator.sendBeacon&&navigator.sendBeacon(STATS_ENDPOINT,new Blob([body],{type:'text/plain'}))))
    fetch(STATS_ENDPOINT,{method:'POST',mode:'no-cors',keepalive:true,headers:{'Content-Type':'text/plain'},body:body});
}catch(e){}
})();
