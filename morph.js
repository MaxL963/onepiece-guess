// Switching games on Home and Friends: the other world opens through a growing circle.
const morph = (() => {
  let stop = () => {};
  function run(op, mcu, toMcu) {
    stop();
    const from = toMcu ? op : mcu, to = toMcu ? mcu : op, root = document.documentElement;
    from.style.display = to.style.display = ''; to.style.zIndex = 1;
    const open = to.animate({ clipPath: ['circle(0% at 75% 50%)', 'circle(125% at 75% 50%)'] }, { duration: 1500, easing: 'cubic-bezier(.6, 0, .3, 1)' });
    root.classList.add('swap'); // the colors blend meanwhile
    stop = () => { stop = () => {}; open.cancel(); root.classList.remove('swap'); from.style.display = 'none'; to.style.zIndex = ''; };
    open.onfinish = () => stop();
  }
  return { run, stop: () => stop() };
})();
