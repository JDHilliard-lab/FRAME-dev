// 21.13: every font file FARMHAND asks for must be in fonts/. Druk-Medium.ttf (not licensed:
// the Commercial Type licence is Druk Bold only) and MessinaSerif-BoldItalic.ttf (only an .otf
// exists) were listed "for when they exist" and 404'd on every load.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const APP = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const SW = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
const missing = (names) => names.filter(n => !fs.existsSync(path.join(root, 'fonts', n)));
const fileNames = (src) => { const out = []; src.replace(/file:\s*'([^']+\.(?:ttf|otf|woff2?))'/g, (m, f) => { out.push(f); return m; }); return out; };

check('PDF_FONT_FACES names only files that ship', () => {
  const a = APP.indexOf('const PDF_FONT_FACES = ['), b = APP.indexOf('];', a);
  const names = fileNames(APP.slice(a, b));
  if (names.length < 4) throw new Error('found ' + names.length + ' names');
  const m = missing(names); if (m.length) throw new Error(m.join(', '));
});
check('the editor brand fonts name only files that ship', () => {
  const a = APP.indexOf('async function _loadEditorBrandFontsInner()'), b = APP.indexOf('];', a);
  const names = fileNames(APP.slice(a, b));
  if (names.length < 4) throw new Error('found ' + names.length + ' names');
  const m = missing(names); if (m.length) throw new Error(m.join(', '));
});
check('index.html @font-face and sw.js precache name only files that ship', () => {
  const names = [];
  (HTML + SW).replace(/fonts\/([A-Za-z0-9_.-]+\.(?:ttf|otf|woff2?))/g, (m, f) => { names.push(f); return m; });
  if (names.length < 3) throw new Error('found ' + names.length);
  const m = missing(names); if (m.length) throw new Error(m.join(', '));
});
check('EXACT BUG: the two missing files are not asked for', () => {
  ['Druk-Medium.ttf', 'MessinaSerif-BoldItalic.ttf'].forEach(f => { if (APP.indexOf("'" + f + "'") >= 0) throw new Error(f); });
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
