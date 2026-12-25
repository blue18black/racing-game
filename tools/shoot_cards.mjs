// リンクを貼ったときに出る絵を作る。img/card.jpg(ふつうのリンク)と img/invite.jpg(さそうリンク。小さい表示では真ん中の正方形だけが出るので、文字は真ん中に収める)。1200x630
// 使い方: serve.py を動かしておき、tools で node shoot_cards.mjs <保存先>
import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
await page.goto(`${process.env.GAME_URL || 'http://localhost:8000/'}?debug=menu`);
await page.waitForSelector('#loading.ask, #loading.done', { timeout: 60000 });
await page.addStyleTag({ content: `
  body > *:not(#card) { display:none !important; } #card { position:fixed; inset:0; overflow:hidden; background:#1f7cf0; }
  #card > img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:50% 40%; }
  #card .rays { opacity:.55; mix-blend-mode:screen; }
  #card .logo { inset:auto; object-fit:contain; height:auto; filter:drop-shadow(0 8px 18px rgba(4,8,24,.55)); }
  #card .logo { width:640px; left:280px; top:0; } #card.invite .logo { width:600px; left:300px; top:6px; }
  #card .band { position:absolute; left:-60px; right:-60px; bottom:52px; height:150px; transform:rotate(-3deg); background:linear-gradient(100deg,#1f7cf0,#1548c8 50%,#1f7cf0); border-block:8px solid #ffd93b; box-shadow:0 14px 40px rgba(4,8,24,.6); }
  #card .words { position:absolute; inset:auto 0 76px; text-align:center; transform:rotate(-3deg); } #card .words b { font:900 86px/1.2 var(--title); font-style:italic; }` });
for (const kind of ['card', 'invite']) {
  await page.evaluate(async (kind) => {
    document.getElementById('card')?.remove();
    const el = document.createElement('div'); el.id = 'card'; el.className = kind === 'card' ? 'plain' : kind;
    el.innerHTML = `<img src="img/key/scene.webp"><img class="rays" src="img/key/rays.webp"><img src="img/key/back.webp"><img src="img/key/front.webp">${kind === 'invite' ? '<div class="band"></div><div class="words"><b class="rich gold" data-t="一緒に遊ぼう!">一緒に遊ぼう!</b></div>' : ''}<img class="logo" src="img/logo.webp">`;
    document.body.append(el);
    await Promise.all([...el.querySelectorAll('img')].map((i) => i.decode())); await document.fonts.ready;
  }, kind);
  await new Promise((r) => setTimeout(r, 300));
  await page.screenshot({ path: `${process.argv[2]}/${kind}.jpg`, type: 'jpeg', quality: 84 });
}
await browser.close();
