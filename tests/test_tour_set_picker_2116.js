// 21.16: "for the tour it might be nice to see this relating to the frame set option" (Jordan, with the
// frame set picker). The step after Frame sets opens the real picker to SHOW it, and closes it when
// the step is left. Read-only: the picker is opened with an onPick that does nothing, and the tour's
// blocker sits over it (z-tour above z-modal), so a click never reaches a tile.
const fs = require('fs'), path = require('path');
const APP = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
const fnBody = (name) => { const i = APP.indexOf('function ' + name + '('); if (i < 0) throw new Error('no ' + name); return APP.slice(i, APP.indexOf('\n}\n', i)); };
const T = APP.slice(APP.indexOf('const FRAME_TOUR = ['), APP.indexOf('const FRAME_TOUR_PHONE = ['));
check('EXACT ASK: a step right after Frame sets shows the picker itself', () => {
  const a = T.indexOf("title: 'Frame sets'"), b = T.indexOf("title: 'The frame set picker'");
  if (a < 0 || b < 0 || b < a) throw new Error('missing or out of order');
  if (T.slice(a, b).split('{ ch:').length - 1 !== 1) throw new Error('not the very next step');
  const s = T.slice(T.lastIndexOf('{ ch:', b), T.indexOf('},', b));
  if (s.indexOf("'#frameSetPicker .fsp-card'") < 0) throw new Error('does not spotlight the picker');
  if (s.indexOf('_tourShowSetPicker()') < 0 || s.indexOf('leave: () => _tourHideSetPicker()') < 0) throw new Error('no show/leave pair');
});
check('it is opened with nothing to apply', () => {
  const b = fnBody('_tourShowSetPicker');
  if (b.indexOf('onPick: () => {}') < 0) throw new Error(b);
  if (/_fpApplyFrameSet|openFrameSetPicker\(/.test(b)) throw new Error('uses the applying picker');
});
check('EXACT RISK: leaving the step closes it, by Next/Back/list AND by ending the tour', () => {
  const go = fnBody('_tourGo'), end = fnBody('endTour');
  const lv = go.indexOf('_tourLeaveStep()'), setI = go.indexOf('_tour.i = i;'), prep = go.indexOf('s.prep()');
  if (lv < 0 || lv > setI || lv > prep) throw new Error('_tourGo does not leave the old step before entering the new one');
  if (end.indexOf('_tourLeaveStep()') < 0 || end.indexOf('_tourLeaveStep()') > end.indexOf('_tour = null')) throw new Error('endTour leaves the picker open');
});
check('the tour sits above a modal, so its blocker covers the picker', () => {
  const z = (n) => parseInt((CSS.match(new RegExp('--' + n + ':\\s*(\\d+)')) || [])[1], 10);
  if (!(z('z-tour') > z('z-modal'))) throw new Error(z('z-tour') + ' vs ' + z('z-modal'));
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
