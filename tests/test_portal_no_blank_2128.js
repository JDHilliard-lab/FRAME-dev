// 21.28: "when I add the image into the frame mockups the entire screen goes black for a split second"
// (Jordan). A page rebuild captures its wall with #view-elevation portalled off screen (.elev-portal:
// position fixed, left -25000px). "#view-elevation { position: relative; }" (20.92) is an ID rule and
// beat the portal's two classes, so the portalled view stayed in .app-content's flex row at full width
// and squeezed #view-deck to 0px: a blank screen for the length of every capture (seen in a Chrome
// screencast: frames at brightness 21 against 124). The portal rule now carries the ID as well.
const fs = require('fs'), path = require('path');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
const rules = [];
CSS.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => { rules.push({ sel: sel.replace(/\/\*[\s\S]*?\*\//g, '').trim(), body }); return m; });
const sels = (r) => r.sel.split(',').map(s => s.trim());
check('EXACT BUG: the portal rule names #view-elevation, so an ID rule cannot pull it back into the row', () => {
  const r = rules.find(x => sels(x).indexOf('#view-elevation.elev-portal') >= 0);
  if (!r) throw new Error('no #view-elevation.elev-portal rule');
  if (!/position:\s*fixed/.test(r.body) || !/left:\s*-25000px/.test(r.body)) throw new Error(r.body.trim());
});
check('no plain #view-elevation rule sets position without the portal rule matching its weight', () => {
  const idPos = rules.filter(x => sels(x).some(s => s === '#view-elevation') && /position\s*:/.test(x.body));
  const portalAt = rules.findIndex(x => sels(x).indexOf('#view-elevation.elev-portal') >= 0);
  if (idPos.length && portalAt < 0) throw new Error('an ID rule sets position and the portal has no ID selector');
  // #view-elevation.elev-portal (1 id + 1 class) outranks #view-elevation (1 id) wherever it sits.
});
check('nothing marks a #view-elevation position !important (that would beat the portal again)', () => {
  const bad = rules.filter(x => sels(x).some(s => s.indexOf('#view-elevation') === 0 && s.indexOf(' ') < 0) && /position\s*:[^;]*!important/.test(x.body));
  if (bad.length) throw new Error(bad.map(b => b.sel).join(' | '));
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
