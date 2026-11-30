// 21.11: in the light theme a white page preview sat on a white panel with the hairline
// border colour and vanished. Page previews use --sheet-edge / --sheet-shadow, which the
// light theme makes darker; the dark theme keeps its old edge.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const S = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const C = fs.readFileSync(path.join(root, 'style.css'), 'utf8').replace(/\r/g, '');
let pass = 0, fail = 0;
function check(name, ok) { if (ok) { pass++; console.log('OK:   ' + name); } else { fail++; console.log('FAIL: ' + name); } }
const rootBlock = C.slice(C.indexOf(':root'), C.indexOf('}', C.indexOf(':root')));
const light = C.slice(C.indexOf('.light-theme {'), C.indexOf('}', C.indexOf('.light-theme {')));
check('dark :root defines --sheet-edge as the plain border', rootBlock.indexOf('--sheet-edge: var(--border-color)') >= 0);
check('light theme overrides --sheet-edge with a real colour', /--sheet-edge:\s*#[0-9a-f]{6}/i.test(light));
check('light theme gives previews a shadow', light.indexOf('--sheet-shadow:') >= 0 && light.indexOf('--sheet-shadow: none') < 0);
const wb = S.slice(S.indexOf("holder.id = 'dsProjCoverPrev'"), S.indexOf("_wbEl('div', 'wb-tags')"));
check('Workbench page uses the sheet edge', wb.indexOf('var(--sheet-edge)') >= 0 && wb.indexOf('var(--sheet-shadow)') >= 0);
const rail = S.slice(S.indexOf('thumb.dataset.thumbKey = _tck') - 600, S.indexOf('thumb.dataset.thumbKey = _tck'));
check('rail thumbnails use the sheet edge when not selected', rail.indexOf("'var(--sheet-edge)'") >= 0);
const tpl = S.slice(S.indexOf('const renderPreview = () => {'), S.indexOf('_mbThumbInner({ elements: it.els }'));
check('template preview card uses the sheet edge', tpl.indexOf('var(--sheet-edge)') >= 0);
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
