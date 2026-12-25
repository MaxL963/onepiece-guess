// Switching games on Home and Friends: Doctor Doom breaks One Piece's picture, Nika's sun burns through Doom's hall (both in backdrop.js). Without WebGL: the other world opens through a growing circle.
const morph = (() => {
  let stop = () => {};
  const api = { run, stop: () => stop(), power: null, hold: undo => { stop = () => { stop = () => {}; undo(); }; } }; // backdrop.js sets power, and holds here what must end when the page changes
  function run(op, mcu, toMcu) {
    stop();
    const from = toMcu ? op : mcu, to = toMcu ? mcu : op, root = document.documentElement;
    from.style.display = to.style.display = ''; to.style.zIndex = 1;
    const undo = api.power?.(from, to, toMcu, () => stop());
    const open = undo ? null : to.animate({ clipPath: ['circle(0% at 75% 50%)', 'circle(125% at 75% 50%)'] }, { duration: 1500, easing: 'cubic-bezier(.6, 0, .3, 1)' });
    root.classList.add('swap'); // the colors blend meanwhile
    stop = () => { stop = () => {}; if (undo) undo(); else open.cancel(); root.classList.remove('swap'); from.style.display = 'none'; to.style.zIndex = ''; };
    if (open) open.onfinish = () => stop();
  }
  return api;
})();
