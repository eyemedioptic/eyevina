import os,re,sys,json,unicodedata
R=sys.argv[1]
HN=["Hà Đông","Hai Bà Trưng","Thanh Xuân","Hoàng Mai","Đống Đa","Cầu Giấy","Nam Từ Liêm","Hoàn Kiếm","Ba Đình","Long Biên","Bắc Từ Liêm","Tây Hồ","Thanh Trì","Hoài Đức","Thanh Oai","Chương Mỹ","Gia Lâm","Đông Anh","Quốc Oai","Thường Tín","Sơn Tây","Đan Phượng","Mê Linh","Sóc Sơn"]
PV=["Bắc Ninh","Hưng Yên","Hải Dương","Vĩnh Phúc","Hà Nam","Bắc Giang","Hải Phòng","Thái Nguyên","Phú Thọ","Hòa Bình","Nam Định","Thái Bình","Ninh Bình","Quảng Ninh","Lạng Sơn","Tuyên Quang"]
REAL={"Hà Đông":("169/16 đường Nghĩa Lộ, Yên Nghĩa, Hà Đông","https://www.google.com/maps/dir/?api=1&destination=20.9525062,105.7385792"),
      "Hai Bà Trưng":("169 Minh Khai, Hai Bà Trưng","https://www.google.com/maps/dir/?api=1&destination=20.9956116,105.8558706")}
def slug(t):
    t=t.replace('Đ','D').replace('đ','d');t=unicodedata.normalize('NFD',t);t=''.join(c for c in t if unicodedata.category(c)!='Mn')
    return 'shop-lens-'+re.sub(r'[^a-z0-9]+','-',t.lower()).strip('-')
have={f[:-5] for f in os.listdir(R+'/tin-tuc')}
def card(name,region):
    s=slug(name); pub=s in have
    if name in REAL:
        addr,maps=REAL[name]; a=f'<p class="na-addr">📍 {addr} <span class="na-tag">Cửa hàng</span></p>'
        b2=f'<a class="na-b" href="{maps}" target="_blank" rel="noopener">Chỉ đường</a>'
    else:
        a='<p class="na-addr">Dành cho khách cần shop lens gần đây hoặc mắt kính gần đây để mua kính áp tròng và nước ngâm lens.</p>'
        b2=f'<a class="na-b na-art" data-slug="{s}" href="{"/tin-tuc/"+s+".html" if pub else "https://zalo.me/0989666559"}"{"" if pub else " target=\"_blank\" rel=\"noopener\""}>{"Xem bài" if pub else "Nhắn Zalo"}</a>'
    return (f'<div class="na-card"><h3>Shop Lens {name}</h3><p class="na-tel">📞 <a href="tel:0989666559">0989 666 559</a></p>{a}'
            f'<div class="na-btn"><a class="na-b na-call" href="tel:0989666559">Gọi</a>{b2}</div></div>')
html=('<!--NEAR-AREAS-START-->\n<div class="near-areas" id="shop-lens-khu-vuc">'
 '<h3 class="na-h">Shop Lens Hà Nội theo quận, huyện</h3><div class="na-grid" data-step="4">'+''.join(card(n,'hn') for n in HN)+'</div>'
 '<button type="button" class="na-more">Xem thêm khu vực</button>'
 '<h3 class="na-h">Shop Lens các tỉnh phía Bắc</h3><div class="na-grid" data-step="4">'+''.join(card(n,'pv') for n in PV)+'</div>'
 '<button type="button" class="na-more">Xem thêm tỉnh</button>'
 '<p class="na-join">🤝 <b>Tìm đại lý hợp tác bán kính áp tròng</b> tại các quận, huyện Hà Nội và tỉnh phía Bắc. Liên hệ hotline/Zalo <a href="tel:0989666559">0989 666 559</a> để nhận chính sách <strong>kính áp tròng sỉ</strong>.</p>'
 '</div>\n<!--NEAR-AREAS-END-->')
css=('<!--NA-CSS-->\n<style>.near-areas{max-width:1100px;margin:26px auto 0}.na-h{text-align:center;font-size:19px;font-weight:700;margin:22px 0 12px}'
 '.na-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.na-card{background:#fff;border:1px solid #eee;border-radius:10px;padding:12px 14px;display:flex;flex-direction:column}'
 '.na-card h3{font-size:15.5px;font-weight:700;margin:0 0 4px}.na-card p{font-size:13.5px;color:#555;margin:0 0 4px;line-height:1.4}.na-tel a{color:#de1820;font-weight:700}'
 '.na-tag{display:inline-block;background:#de1820;color:#fff;font-size:11px;border-radius:8px;padding:0 6px;margin-left:2px}'
 '.na-btn{display:flex;gap:6px;margin-top:auto;padding-top:6px}.na-b{flex:1;text-align:center;border-radius:18px;padding:6px 8px;font-size:13px;font-weight:600;border:1px solid #333;white-space:nowrap}'
 '.na-call{background:#333;color:#fff}.na-b:hover{background:#000;color:#fff}.na-card.na-hide{display:none}'
 '.na-more{display:block;margin:12px auto 0;border:1px solid #333;background:#fff;border-radius:22px;padding:8px 20px;font-weight:600;font-size:14px;cursor:pointer;font-family:inherit}.na-more:hover{background:#333;color:#fff}'
 '.na-join{max-width:920px;margin:22px auto 0;text-align:center;background:#fff7e0;border-radius:10px;padding:12px 14px;font-size:14px;color:#444}.na-join a{color:#de1820;font-weight:700}'
 '@media(max-width:900px){.na-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:360px){.na-card{padding:10px}.na-b{font-size:12px;padding:6px 4px}}</style>\n<!--NA-CSS-END-->')
js=('<!--NA-JS--><script>(function(){document.querySelectorAll(".near-areas .na-grid").forEach(function(g){var c=[].slice.call(g.children),st=+g.dataset.step,shown=st,btn=g.nextElementSibling;'
 'function upd(){c.forEach(function(x,i){x.classList.toggle("na-hide",i>=shown)});btn.style.display=shown>=c.length?"none":""}'
 'btn.onclick=function(){shown+=st;upd()};upd()});'
 'fetch("/tools/articles.json").then(function(r){return r.json()}).then(function(a){var s={};a.forEach(function(x){s[x.slug]=1});'
 'document.querySelectorAll(".na-art").forEach(function(l){if(s[l.dataset.slug]){l.href="/tin-tuc/"+l.dataset.slug+".html";l.removeAttribute("target");l.textContent="Xem bài"}})}).catch(function(){})})();</script><!--NA-JS-END-->')
f=R+'/index.html';s=open(f).read()
s=re.sub(r'<!--NEAR-AREAS-START-->.*?<!--NEAR-AREAS-END-->','',s,flags=re.S)
s=re.sub(r'<!--NA-CSS-->.*?<!--NA-CSS-END-->\n?','',s,flags=re.S)
s=re.sub(r'<!--NA-JS-->.*?<!--NA-JS-END-->\n?','',s,flags=re.S)
anchor='    <p class="near-note">'
assert anchor in s
s=s.replace(anchor,html+'\n'+anchor,1)
s=s.replace('</head>',css+'\n</head>',1)
i=s.rfind('</body>');s=s[:i]+js+'\n'+s[i:]
s=s.replace('EYE VINA có 2 cửa hàng tại Hà Nội – bấm "Chỉ đường" để Google Maps dẫn bạn đến shop gần nhất.','EYE VINA có 2 cửa hàng tại Hà Nội – bấm "Chỉ đường" để Google Maps dẫn bạn đến shop gần nhất, và đang tìm đại lý hợp tác bán kính áp tròng tại các quận, huyện Hà Nội và tỉnh phía Bắc.')
open(f,'w').write(s)
print('ok', sum(slug(n) in have for n in HN+PV),'published')
