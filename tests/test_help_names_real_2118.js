// 21.18: EVERY BOLD NAME IN THE HELP REFERENCE IS A REAL CONTROL, OR KNOWN PROSE. The old check was a
// fixed list searched across all of app.js, which holds Help itself, so a renamed control never
// failed: Help still said + Add client elevation (it is + Add client sheet since 20.65) and split per
// panel (Split per window panel), and the empty-wall hint named an Import Frames button that never
// existed. Now every <strong> in the reference sections (What's New and the version history are
// left alone: they describe old builds on purpose) must appear in index.html or in app.js OUTSIDE
// HELP_REFERENCE_DATA, or be listed below as prose. Adding to PROSE is a decision, not a fix.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const A = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const H = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
const PROSE = [
  'Pin them and build the deck', 'Firefox and Safari', 'IN / CM / MM', 'Double-click a spacing or edge-gap number to type it',
  'Window &gt; Utilities &gt; Scripts', 'date of the drawing set', 'REF.SUB', 'REF.FRAME',
  'A REF image never sits next to artwork being proposed to the client.', 'A public domain image must be modified',
  'Stay with public domain.', 'No known copyright restrictions', 'U.S. Government works', 'Modify substantially',
  'Check the content', 'Keep a source PDF', 'ARTIST.CATEGORY.SEQUENCE', 'image size with bleed', 'MICH-41-12_1.75_0.625.png',
];
const a = A.indexOf('const HELP_REFERENCE_DATA'), e = A.indexOf('\n];', a), v = A.indexOf("id: 'version'", a);
const help = A.slice(a, v);
const ui = (A.slice(0, a) + A.slice(e) + H).toLowerCase().replace(/&amp;/g, '&');
const norm = (t) => t.replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&hellip;|…/g, '').replace(/[.:]+$/, '').trim().toLowerCase();
const names = [];
help.replace(/<strong[^>]*>([^<]+)<\/strong>/g, (m, t) => { if (names.indexOf(t.trim()) < 0) names.push(t.trim()); return m; });

check('the reference sections were found and carry bold names', () => {
  if (a < 0 || v < 0 || e < 0 || v > e) throw new Error('landmarks');
  if (names.length < 150) throw new Error('only ' + names.length + ' names');
});
check('EXACT BUG: every bold name in the Help reference is in the UI, or listed as prose', () => {
  const miss = names.filter(n => PROSE.indexOf(n) < 0 && ui.indexOf(norm(n)) < 0);
  if (miss.length) throw new Error(miss.length + ' not in the app: ' + miss.join(' | '));
});
check('the prose list carries nothing stale (each entry is still in Help, and is NOT a real label)', () => {
  const gone = PROSE.filter(p => names.indexOf(p) < 0);
  if (gone.length) throw new Error('no longer in Help, drop from PROSE: ' + gone.join(' | '));
  const real = PROSE.filter(p => ui.indexOf(norm(p)) >= 0);
  if (real.length) throw new Error('now a real label, drop from PROSE: ' + real.join(' | '));
});
check('the three stale names are gone', () => {
  if (help.indexOf('+ Add client elevation') >= 0) throw new Error('+ Add client elevation');
  if (help.indexOf('split per panel') >= 0) throw new Error('split per panel');
  if (A.indexOf('Import Frames') >= 0) throw new Error('Import Frames');
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
