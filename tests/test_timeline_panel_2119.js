// 21.19: "the dates below stages ... designers will not know they need to fill it in. Should be a
// check box and maybe when its on you fill it in on the page, or have a dropdown of choices" and
// "shorten the process and timeline panel" (Jordan). Dates under stages is a switch; on, each stage
// has a date field with a list (TBD, quarters, months) and the page shows TBD until filled; off
// hides them and keeps them. (The panel's height, 743 off / 781 on against 783, was measured in
// headless Chrome: jsdom has no layout.)
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
(async () => {
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const dom = new JSDOM(htmlSrc, { url: 'https://example.com/', pretendToBeVisual: true, runScripts: 'outside-only' });
  const { window } = dom;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.fetch = () => Promise.reject(new Error('no network in test'));
  window.HTMLElement.prototype.scrollIntoView = function () {};
  global.window = window; global.document = window.document; global.navigator = window.navigator;
  const testBlock = `
    window.__testResults = [];
    const __check = (label, fn) => { try { fn(); window.__testResults.push({ label, ok: true }); } catch (e) { window.__testResults.push({ label, ok: false, err: e.message }); } };
    window.__run = (async () => {
      _autosaveToldUser = true; scheduleAutosave = () => {}; pushHistory = () => {};
      renderDeckPageCanvas = async () => null; _dsBrandFontsReady = async () => {};
      dashProjectData = [];
      const S5 = 'Discovery | A\\nConcept | B\\nArtwork | C\\nProcurement | D; E\\nInstall | F';
      __check('a project from before the switch shows its dates if it has any, and none if not', () => {
        editorialContent.timeline = S5; delete editorialContent.timelineDates;
        editorialContent.timelineNotes = {};
        if (_tlDatesOn()) throw new Error('on with no dates');
        editorialContent.timelineNotes = { 2: 'Q3 2023 | Installation' };
        if (!_tlDatesOn()) throw new Error('an old project lost its dates');
        if (_timelineNotes(2)[0].date !== 'Q3 2023') throw new Error(JSON.stringify(_timelineNotes(2)));
      });
      __check('EXACT ASK: turning it on puts TBD under every stage that has no date, so the page shows where they go', () => {
        editorialContent.timelineNotes = { 2: 'Q3 2023 | Installation' }; editorialContent.timelineDates = false;
        _tlSetDatesOn(true);
        for (let i = 0; i < 5; i++) { const n = _timelineNotes(i); if (!n.length) throw new Error('stage ' + i + ' has no date'); }
        if (_timelineNotes(0)[0].date !== 'TBD') throw new Error('not TBD: ' + JSON.stringify(_timelineNotes(0)));
        if (_timelineNotes(2)[0].date !== 'Q3 2023') throw new Error('a typed date was overwritten');
      });
      __check('off hides them from the page and keeps what was typed', () => {
        _tlSetDatesOn(false);
        if (_timelineNotes(2).length) throw new Error('still drawn');
        if ((editorialContent.timelineNotes || {})[2] !== 'Q3 2023 | Installation') throw new Error('lost: ' + JSON.stringify(editorialContent.timelineNotes));
        _tlSetDatesOn(true);
      });
      __check('a date and what happens are written in the stored form, pipes and line breaks cleaned', () => {
        _tlWriteNotes(1, [{ date: 'Q2 2027', text: 'Kick | off' }, { date: '', text: '' }, { date: 'May 2027', text: '' }]);
        if (editorialContent.timelineNotes[1] !== 'Q2 2027 | Kick   off\\nMay 2027'.replace('Kick   off', 'Kick   off')) {
          const v = editorialContent.timelineNotes[1];
          if (v.split('\\n').length !== 2 || v.indexOf('Q2 2027 | Kick') !== 0 || v.split('|').length !== 2) throw new Error(JSON.stringify(v));
        }
        _tlWriteNotes(1, []); if ((editorialContent.timelineNotes || {})[1] != null) throw new Error('an empty stage kept a note');
      });
      __check('EXACT ASK: the list of choices is TBD, then quarters from now, then months', () => {
        const c = _tlDateChoices(new Date(2026, 10, 30));
        // 21.21: six quarters and six months, so the menu stays short.
        if (c[0] !== 'TBD' || c[1] !== 'Q4 2026' || c[2] !== 'Q1 2027' || c[6] !== 'Q1 2028') throw new Error(c.slice(0, 7).join(','));
        if (c[7] !== 'November 2026' || c[12] !== 'April 2027' || c.length !== 13) throw new Error(c.slice(7).join(','));
      });
      __check('Preflight warns for each date still reading TBD, and not once they are off', () => {
        editorialContent.timelineStyle = 'pills';
        const pages = [{ kind: 'card', type: 'timeline' }];
        _tlWriteNotes(0, [{ date: 'TBD' }]); _tlWriteNotes(1, [{ date: 'Q1 2027' }]);
        const n = _timelinePreflight(pages).length;
        const tbd = [0,1,2,3,4].filter(i => _tlNoteRows(i).some(r => r.date === 'TBD')).length;
        if (n !== tbd || n < 1) throw new Error(n + ' warnings for ' + tbd + ' TBD');
        editorialContent.timelineDates = false;
        if (_timelinePreflight(pages).length) throw new Error('warned while off');
        editorialContent.timelineDates = true;
        if (_timelinePreflight([]).length) throw new Error('warned with no timeline page');
      });
      __check('EXACT ASK: the panel has the switch, a date field with the list per stage, and no syntax textarea', () => {
        const host = document.createElement('div'); document.body.appendChild(host);
        _dsRenderCenter = () => {}; _dsRenderRail = () => {}; _dsRenderTools = () => {};
        _tlPanelPillsInto(host, document.createElement('div'));
        if (!host.querySelector('[data-tl=dates].lg-switch.on')) throw new Error('no switch, or not on');
        const cards = host.querySelectorAll('.tl-stage');
        if (cards.length !== 5) throw new Error(cards.length + ' cards');
        cards.forEach((c, i) => { const d = c.querySelector('.tl-date-btn'); if (!d) throw new Error('stage ' + i + ' has no date button'); });
        // 21.21: no native datalists (they filtered by what was typed, so TBD offered only TBD).
        if (host.querySelector('datalist, input[list]') || document.getElementById('tlDateChoices')) throw new Error('a datalist is back');
        if (host.innerHTML.indexOf('Dates below the stage') >= 0 || host.innerHTML.indexOf('Q3 2023 | Installation') >= 0 && host.querySelector('textarea[placeholder*="|"]')) throw new Error('the syntax textarea is back');
        editorialContent.timelineDates = false; host.innerHTML = '';
        _tlPanelPillsInto(host, null);
        if (host.querySelector('.tl-date-btn')) throw new Error('date fields shown while off');
        editorialContent.timelineDates = true;
      });
      __check('shorter: Style and type is folded, the stem sits with the approvals, one card per stage', () => {
        const host = document.createElement('div'); document.body.appendChild(host);
        const sty = document.createElement('div'); sty.id = 'tlStyProbe';
        _tlPanelPillsInto(host, sty);
        const ty = host.querySelector('[data-tl=type]');
        if (!ty || !ty._det || ty._det.open) throw new Error('Style and type is not folded');
        if (!ty.contains(sty)) throw new Error('the style choice is not in the fold');
        const proc = host.querySelectorAll('.tl-stage')[3];
        const sel = proc.querySelector('select');
        if (!sel || !sel.parentNode.querySelector('textarea')) throw new Error('stem is not beside the approvals');
        if (host.querySelectorAll('input[type=color]').length !== 5) throw new Error('colour per stage');
        if (host.innerHTML.indexOf('Back to black') >= 0) throw new Error('per-stage reset is back (All black does it)');
      });
      // 21.20: "keep the TBD but maybe have some instant fill text to choose from" (Jordan).
      __check('EXACT ASK 21.20/21.21: the date and What happens open full menus (no filtering), approvals first', () => {
        const c = _tlWhatChoices({ label: 'Concept', milestones: ['Concept Approval'] });
        if (c[0] !== 'Concept Approval') throw new Error('first: ' + c[0]);
        if (c.indexOf('Kick-off meeting') < 0 || c.indexOf('Installation') < 0) throw new Error(c.join(','));
        if (c.length !== new Set(c).size) throw new Error('duplicates');
        editorialContent.timelineDates = true;
        _tlWriteNotes(1, [{ date: 'TBD', text: 'x' }]);
        const host = document.createElement('div'); document.body.appendChild(host);
        _tlPanelPillsInto(host, null);
        // 21.21: "the drop menus are buggy" (Jordan). Each list is the app's own menu and shows EVERY
        // choice, whatever the field already holds.
        const card = host.querySelectorAll('.tl-stage')[1];
        const db = card.querySelector('.tl-date-btn');
        db.click();
        let m = document.querySelector('.frame-menu');
        const labels = m ? Array.from(m.querySelectorAll('button')).map(b => b.textContent.replace(/^[✓  ]+/, '').trim()) : [];
        if (labels.length < 13 || labels.indexOf('TBD') < 0 || !labels.some(l => /^Q\\d \\d{4}$/.test(l)) || !labels.some(l => l.indexOf('Type a date') === 0)) throw new Error('date menu: ' + labels.join(','));
        Array.from(m.querySelectorAll('button')).find(b => /Q\\d \\d{4}/.test(b.textContent)).click();
        if (!/^Q\\d \\d{4}/.test(_tlNoteRows(1)[0].date)) throw new Error('pick did not land: ' + JSON.stringify(_tlNoteRows(1)));
        if (_tlNoteRows(1)[0].text !== 'x') throw new Error('the blurb was lost picking a date');
        const wb = card.querySelector('.tl-what-btn');
        const what = card.querySelector('input[placeholder^="What happens"]');
        what.value = 'Something typed'; wb.click();
        m = document.querySelector('.frame-menu');
        const w = Array.from(m.querySelectorAll('button')).map(b => b.textContent.trim());
        const own = (_timelineStages()[1].milestones || [])[0];
        if (own && w[0] !== own) throw new Error('approval not first: ' + w.slice(0, 3).join(','));
        if (w.length < 10 || w.indexOf('Installation') < 0) throw new Error('blurb menu filtered: ' + w.join(','));
        Array.from(m.querySelectorAll('button')).find(b => b.textContent.trim() === 'Installation').click();
        if (_tlNoteRows(1)[0].text !== 'Installation' || what.value !== 'Installation') throw new Error('blurb pick did not land');
      });
    })();
  `;
  const quiet = console.error; console.error = () => {};
  try { window.eval(src + '\n' + testBlock); await window.__run; await new Promise(r => setTimeout(r, 20)); } catch (e) { console.error = quiet; console.error('LOAD/RUN FAILED:', e.message); process.exit(1); }
  console.error = quiet;
  const all = window.__testResults || [];
  const bad = all.filter(r => !r.ok);
  all.forEach(r => console.log((r.ok ? 'OK:  ' : 'FAIL:') + ' ' + r.label + (r.ok ? '' : ' -> ' + r.err)));
  console.log('\n--- Summary ---');
  console.log(bad.length ? bad.length + ' FAILURES' : 'ALL PASSED (' + all.length + ')');
  process.exit(bad.length ? 1 : 0);
})();
