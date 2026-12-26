const {chromium}=require('playwright'),fs=require('fs');(async()=>{const F=(process.env.CK_CORE||'../CK-BIOMECHANICS-3D/ck-core')+'/fonts/';const b64=f=>fs.readFileSync(F+f).toString('base64');
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
const css=`<style>@font-face{font-family:M;src:url(data:font/woff2;base64,${b64('montserrat-cyrillic-wght-normal.woff2')});unicode-range:U+0400-04FF;font-weight:100 900}@font-face{font-family:M;src:url(data:font/woff2;base64,${b64('montserrat-latin.woff2')});font-weight:100 900}
body{margin:0;background:transparent;font-family:M;color:#fff}.a{position:absolute;box-sizing:border-box}.c{left:60px;right:60px;text-align:center;font-weight:800;letter-spacing:-.02em;text-shadow:0 3px 26px rgba(0,0,0,.7),0 1px 4px rgba(0,0,0,.5)}
.s{left:70px;right:70px;text-align:center;font-weight:700;font-size:50px;line-height:1.18;text-shadow:0 2px 16px rgba(0,0,0,.9),0 1px 3px #000}.n{left:0;right:0;text-align:center;font-weight:600;font-size:32px;text-shadow:0 2px 12px #000;color:#e6ebf1}
.k{border-radius:34px;padding:38px 44px;background:rgba(12,18,28,.66);border:2px solid rgba(255,255,255,.20)}.y{font-weight:700;font-size:32px;color:#ff9f8c;letter-spacing:.02em}.h{font-weight:800;letter-spacing:-.015em;line-height:1.14}.r{font-weight:500;font-size:25px;line-height:1.35;color:#c3ccd8}</style>`;
const SY=1512; const sub=(t,y=SY)=>`<div class="a s" style="top:${y}px">${t}</div>`; const T={};
// subtitles: short phrases of the voice-over, word for word
const S=JSON.parse(fs.readFileSync('subs.json')); S.forEach((x,i)=>T['sub'+String(i).padStart(2,'0')]=sub(x.t,x.y||SY));
T.wis='<div class="a c" style="top:1250px;font-size:76px;line-height:1.08">Зубы мудрости</div>';
T.w8='<div class="a c" style="top:236px;font-size:46px;line-height:1.14">С зубами<br>мудрости</div>'; T.w0='<div class="a c" style="top:1256px;font-size:46px;line-height:1.14">Без зубов<br>мудрости</div>';
T.poss='<div class="a n" style="top:1378px;font-size:27px;line-height:1.25">Возможные сценарии,<br>темп у всех разный</div>';
T.card1=`<div class="a k" style="left:70px;right:70px;top:1010px;height:426px"><div class=y>Наблюдение, 2013 · в среднем 38,4 года</div><div class=h style="font-size:66px;margin-top:12px">18 человек<br>без брекетов</div><div style="display:flex;justify-content:space-between;margin-top:70px;font-weight:700;font-size:34px"><span>20 лет</span><span>60 лет</span></div><div class=r style="margin-top:12px">Tsiopas et al., Eur J Orthod. DOI 10.1093/ejo/cjr121</div></div>`;
T.card2=`<div class="a k" style="left:70px;right:70px;top:1130px;height:306px"><div class=y>Обзор 40 исследований, 2021</div><div class=h style="font-size:54px;margin-top:12px">Зубные дуги меняются в&nbsp;течение жизни</div><div class=r style="margin-top:18px">Rajbhoj et al., AJODO. DOI 10.1016/j.ajodo.2021.02.014</div></div>`;
T.meta='<div class="a n" style="top:1600px">Это образ, а не модель челюсти</div>';
T.less='<div class="a c" style="top:196px;font-size:96px;line-height:1.05">Меньше места</div>';
T.arch='<div class="a c" style="top:236px;font-size:56px;line-height:1.14">Зубная дуга<br>может стать короче</div>'; T.can='<div class="a c" style="top:0;font-size:38px">между клыками</div>';
const kd=(x,y,h,r)=>`<div class="a k" style="${x};width:462px;top:1180px;height:306px;padding:28px 30px"><div class=y style="font-size:28px">${y}</div><div class=h style="font-size:39px;margin-top:10px">${h}</div><div class=r style="font-size:22px;margin-top:16px;position:absolute;bottom:24px;left:30px;right:24px">${r}</div></div>`;
T.k24=kd('left:60px','Метаанализ, 2024','Могут способствовать скученности','Palikaraki et al., Angle Orthod. DOI 10.2319/032323-205.1'); T.k21=kd('right:60px','Наблюдение, 2021','Значимого влияния не нашли','Zigante et al., IJERPH, 12–21 год. DOI 10.3390/ijerph181910070');
T.notonly='<div class="a c" style="top:1240px;font-size:72px;line-height:1.12;left:20px;right:20px">Восьмёрки —<br>не единственная причина</div>';
T.noguar='<div class="a c" style="top:1240px;font-size:88px;line-height:1.08">Удаление —<br>не гарантия</div>';
T.y1='<div class="a c" style="top:1290px;font-size:80px;line-height:1.08">Жевание толкает<br>зубы вперёд</div>';
T.y2='<div class="a c" style="top:1290px;font-size:88px;line-height:1.08">Дуга короче<br>и уже</div>';
T.y3='<div class="a c" style="top:1290px;font-size:84px;line-height:1.08">Причина —<br>не хватает места</div>';
T.n1='<div class="a n" style="top:1590px;font-size:28px;line-height:1.3;font-weight:500">Упрощённая схема<br>Southard et al., 1990 · 15 человек</div>';
T.n2='<div class="a n" style="top:1590px;font-size:28px;line-height:1.3;font-weight:500">Наблюдение 18 человек без брекетов<br>Tsiopas et al., 2013</div>';
T.n3='<div class="a n" style="top:1590px;font-size:28px;line-height:1.3;font-weight:500">Упрощённая схема · причин обычно несколько</div>';
T.mm='<div class="a c" style="top:620px;font-size:60px;line-height:1.1">−1 мм<div style="font-size:32px;font-weight:600;letter-spacing:0;margin-top:8px">между клыками<br>в среднем за 38 лет</div></div>';
T.dis='<div class="a k" style="left:60px;right:60px;top:1130px;height:350px;padding:30px 40px"><div class=h style="font-size:52px">Исследования расходятся</div><div style="display:flex;gap:36px;margin-top:20px"><div style="flex:1"><div class=y style="font-size:30px">Метаанализ, 2024</div><div class=h style="font-size:36px;margin-top:6px">Могут<br>способствовать</div></div><div style="flex:1"><div class=y style="font-size:30px">Наблюдение, 2021</div><div class=h style="font-size:36px;margin-top:6px">Значимого влияния<br>не нашли</div></div></div><div class=r style="font-size:23px;margin-top:20px">Palikaraki, Angle Orthod · Zigante, IJERPH (12–21 год)</div></div>';
T.fin='<div class="a c" style="top:1240px;font-size:88px;line-height:1.07">Время меняет<br>даже наши зубы</div>';
T.hand='<div class="a c" style="top:1486px;font-size:56px;letter-spacing:0">@dr.ck.ortho</div><div class="a n" style="top:1562px;font-size:38px">О зубах простыми словами</div>';
T.brand='<div class="a n" style="top:150px;font-size:28px;letter-spacing:.2em;font-weight:700">CK BIOMECHANICS STUDIO</div>';
for(const k in T){await p.setContent(css+T[k]);await p.evaluate(()=>document.fonts.ready);const w=await p.evaluate(()=>[...document.querySelectorAll('.a')].some(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+3&&e.classList.contains('k')));if(w)console.log('OVERFLOW',k);await p.screenshot({path:`x_${k}.png`,omitBackground:true})}await b.close()})()
