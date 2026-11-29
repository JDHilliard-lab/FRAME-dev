// 21.10: THE GALLERY PASS. "I like the look of the UI after, lets change it so its aligned with the
// other designs" (Jordan): the Farmboy site, the Ford catalogue and the Artist portal. The dark
// theme's accent is paper now, so anything that put WHITE text on an accent fill reads white on
// white (the prototype did exactly that to Generate PDF, Go and Combine). Text on an accent fill
// is --on-accent, in CSS and in app.js's inline styles.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const CSS = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
const ACC = /background(?:-color)?\s*:\s*var\(--(accent|accent-hover|ui-active|btn-primary)\b/;
const WHITE = /(?:^|[^-\w])color\s*:\s*(#fff\b|#ffffff\b|white\b)/i;

check('EXACT BUG: no CSS rule puts white text on an accent fill', () => {
  const bad = [];
  CSS.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => { if (ACC.test(body) && WHITE.test(body)) bad.push(sel.trim().slice(-60)); return m; });
  if (bad.length) throw new Error(bad.length + ' rules: ' + bad.slice(0, 5).join(' | '));
});
check('EXACT BUG: no app.js line sets an accent fill with white text', () => {
  const bad = APP.split('\n').filter(l => /var\(--(accent|ui-active|btn-primary|accent-hover)\)/.test(l)
    && (WHITE.test(l) || /\.color\s*=\s*[^;]*'(#fff|#ffffff|white)'/.test(l) || /color:\s*'\s*\+\s*\([^)]*'(#fff|#ffffff|white)'/.test(l)));
  if (bad.length) throw new Error(bad.length + ' lines, first: ' + bad[0].trim().slice(0, 140));
});
check('--on-accent is declared for both themes, and the dark accent is paper', () => {
  const lt = CSS.indexOf('.light-theme {');
  const darkRoot = CSS.slice(0, lt), light = CSS.slice(lt, CSS.indexOf('}', lt));
  if (darkRoot.indexOf('--on-accent:') < 0) throw new Error('not in :root');
  if (light.indexOf('--on-accent:') < 0) throw new Error('not in .light-theme');
  if (darkRoot.indexOf('--accent: #f4f2ee;') < 0) throw new Error('dark accent is not paper');
  if (darkRoot.indexOf('--ui-active: #f4f2ee;') < 0) throw new Error('a second accent survives (--ui-active)');
});
check('section labels are small spaced capitals on a hairline, not Druk', () => {
  const i = CSS.lastIndexOf('.section-title {'); const r = CSS.slice(i, CSS.indexOf('}', i));
  if (r.indexOf('var(--ui-font)') < 0 || r.indexOf('letter-spacing: 0.16em') < 0 || r.indexOf('1px solid') < 0) throw new Error(r);
});
check('a switch knob that is on reads --on-accent, never white on paper', () => {
  if (CSS.indexOf('.lg-switch.on .lg-switch-knob { transform: translateX(12px); background: var(--on-accent); }') < 0) throw new Error('lg-switch knob');
  if (CSS.indexOf('.pill-toggle.active .pill-toggle-knob { left: 16px; background: var(--on-accent); }') < 0) throw new Error('pill toggle knob');
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
