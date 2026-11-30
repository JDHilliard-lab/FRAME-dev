// 21.14: "for the take a virtual tour can we add in the frame options how to get it, as well as the
// frame sets and the other buttons on the floor plan page" (Jordan). One step per control, each
// pointing at the control itself first, in the chapter where it is used.
const fs = require('fs'), path = require('path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
const a = APP.indexOf('const FRAME_TOUR = ['), b = APP.indexOf('const FRAME_TOUR_PHONE = [');
const T = APP.slice(a, b);
const step = (title) => { const i = T.indexOf("title: '" + title + "'"); if (i < 0) throw new Error('no step ' + title); return T.slice(T.lastIndexOf('{ ch:', i), T.indexOf('},', i)); };
const WANT = [
  ['Frame sets', 1, ".fp-frames-btn'"],
  ['What kind of piece', 1, ".fp-cat-wrap'"],
  ['Move or change', 1, ".fp-move-btn'"],
  ['Choosing the frame', 2, "'#swatchSelectedDisplay'"],
  ['Draw the wall line', 4, ".fp-line-btn'"],
];
WANT.forEach(([title, ch, sel]) => check('EXACT ASK: a step for ' + title + ', aimed at the control first, in chapter ' + ch, () => {
  const s = step(title);
  if (s.indexOf('{ ch: ' + ch + ',') !== 0) throw new Error('chapter: ' + s.slice(0, 12));
  const t = s.slice(s.indexOf('target: ['), s.indexOf('],', s.indexOf('target: [')));
  if (t.indexOf(sel) < 0 || t.indexOf(sel) > t.indexOf(',')) throw new Error('first target is not ' + sel + ': ' + t);
  if (s.indexOf('prep: () =>') < 0) throw new Error('no prep');
}));
check('every targeted class and id exists in app.js or index.html', () => {
  const H = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ['fp-frames-btn', 'fp-cat-wrap', 'fp-move-btn', 'fp-line-btn'].forEach(c => { if (APP.indexOf("'action-btn btn-secondary " + c + "'") < 0 && APP.indexOf("'" + c + "'") < 0) throw new Error(c); });
  if (H.indexOf('id="swatchSelectedDisplay"') < 0) throw new Error('swatchSelectedDisplay');
});
check('the line step names all five line styles the menu offers', () => {
  const s = step('Draw the wall line');
  ['Single', 'Diptych', 'Triptych', 'Breaker', 'Wrap'].forEach(w => { if (s.indexOf(w) < 0) throw new Error(w); });
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
