// さそうリンク join/?123456 から、ゲーム本体へ進む。受け取るのは6けたの数字だけ
(() => {
  const code = /^\?(\d{6})(?:&|=|$)/.exec(location.search)?.[1];
  location.replace(new URL(code ? `../?room=${code}` : '../', location.href.split(/[?#]/)[0]));
})();
