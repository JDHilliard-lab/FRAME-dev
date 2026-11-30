// 21.20: "maybe we need text under the icons" (Jordan, with Deck Studio's view tabs and the Settings
// tabs). Each icon tab carries its name in a .tab-cap caption under the icon.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const A = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const H = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const C = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
let pass = 0, fail = 0;
const check = (label, fn) => { try { fn(); pass++; console.log('OK:   ' + label); } catch (e) { fail++; console.log('FAIL: ' + label + ' -> ' + e.message); } };
check('EXACT ASK: the four Deck Studio view tabs say their name under the icon', () => {
  [['dsTabBtnProject', 'Project'], ['dsTabBtnPages', 'Pages'], ['dsTabBtnTemplates', 'Templates'], ['dsTabBtnPlans', 'Plans']].forEach(([id, cap]) => {
    const i = H.indexOf('id="' + id + '"'); const b = H.slice(H.lastIndexOf('<button', i), H.indexOf('</button>', i));
    const svgEnd = b.lastIndexOf('</svg>'), capAt = b.indexOf('<span class="tab-cap">' + cap + '</span>');
    if (capAt < 0 || capAt < svgEnd) throw new Error(id + ': caption missing or not under the icon');
  });
});
check('EXACT ASK: the Settings tabs say their name under the icon', () => {
  const i = A.indexOf('APP_SETTINGS_TABS.forEach(([k, label, tip, ico]) => {'); const b = A.slice(i, A.indexOf('tabs.appendChild(b);', i));
  if (b.indexOf('tab-captioned') < 0 || b.indexOf('<span class="tab-cap"></span>') < 0 || b.indexOf(".tab-cap').textContent = label") < 0) throw new Error(b);
});
check('the caption is styled small and spaced, the tab stacks icon over name', () => {
  const r = C.slice(C.indexOf('.frame-tab.tab-captioned {'), C.indexOf('}', C.indexOf('.frame-tab.tab-captioned {')));
  if (r.indexOf('flex-direction: column') < 0) throw new Error('not stacked');
  const q = C.slice(C.indexOf('.frame-tab.tab-captioned .tab-cap {'), C.indexOf('}', C.indexOf('.frame-tab.tab-captioned .tab-cap {')));
  if (q.indexOf('text-transform: uppercase') < 0 || q.indexOf('letter-spacing') < 0) throw new Error(q);
});
console.log('\n--- Summary ---');
console.log(fail ? fail + ' FAILURES' : 'ALL PASSED (' + pass + ')');
process.exit(fail ? 1 : 0);
