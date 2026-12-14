// Live practice on the chapter pages and the challenge page. Questions come from the
// LogiCubed engine (engine.js, window.LC), the same generators the app uses, so a
// chapter + seed + difficulty here is the same question as in the app.
(function () {
  'use strict';
  var IOS = 'https://apps.apple.com/app/id6840308295';
  var LEVELS = [
    // The app's three levels, at the difficulty each one opens at (src/engine/core/levels.ts).
    { d: 1, name: 'Basics' },
    { d: 3, name: 'Exam standard' },
    { d: 4, name: 'Hard' },
  ];

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function randomSeed() {
    var a = new Uint32Array(1);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return (a[0] % 2000000000) + 1;
  }

  // The app's challenge links and mistake replays open /q/<chapter>/<seed>.
  function challengeUrl(chapter, seed, d, mine) {
    var qs = [];
    if (d && d !== 3) qs.push('d=' + d);
    if (mine) qs.push('m=1');
    return '/q/' + chapter + '/' + seed + '/' + (qs.length ? '?' + qs.join('&') : '');
  }

  // Questions that need a drawn figure (nets, folded paper, figure series) are left to the
  // app; the web shows only questions whose stem and options read fully as text.
  var NEEDS_FIGURE = /shown|this net|the figure|diagram|which number marks|in the figure/i;
  function readsAsText(q) {
    if (NEEDS_FIGURE.test(q.stem)) return false;
    for (var i = 0; i < q.options.length; i++) if (q.options[i].visual != null) return false;
    return true;
  }

  function make(chapter, d, subtypes, seed) {
    for (var tries = 0; tries < 400; tries++) {
      // No subtype is passed, so chapter + seed + difficulty alone rebuilds the question
      // (that is all a /q/ link carries); unsuitable draws are skipped instead.
      var s = seed || randomSeed();
      var q;
      try { q = window.LC.generate(chapter, s, d); } catch (e) { q = null; }
      if (q && (seed || (readsAsText(q) && (!subtypes || !subtypes.length || subtypes.indexOf(q.subtype) >= 0)))) return q;
      if (seed) return null;
    }
    return null;
  }

  function stemNode(text) {
    var box = el('div', { class: 'stem' });
    text.split('\n').forEach(function (line) { box.appendChild(el('p', { text: line })); });
    return box;
  }

  function stepsList(steps, from, cls) {
    var ol = el('ol', { class: cls || 'steps', start: String(from + 1) });
    steps.forEach(function (s) { ol.appendChild(el('li', { text: s.text })); });
    return ol;
  }

  function tricksFor(q) {
    var ids = [];
    if (q.trickId) ids.push(q.trickId);
    return ids.map(function (id) { return window.LC.tricks[id]; }).filter(Boolean);
  }

  // One question card. onDone(correct) fires once, on the first answer.
  function card(q, n, onDone, opts) {
    opts = opts || {};
    var box = el('article', { class: 'qcard', 'aria-label': 'Question ' + n });
    box.appendChild(el('p', { class: 'qn', text: 'Question ' + n }));
    box.appendChild(stemNode(q.stem));
    var list = el('div', { class: 'opts', role: 'group', 'aria-label': 'Answer options' });
    var out = el('div', { class: 'after', 'aria-live': 'polite' });
    var answered = false;
    q.options.forEach(function (o) {
      var b = el('button', { type: 'button', class: 'opt' }, [el('b', { text: o.id }), el('span', { text: o.label })]);
      b.addEventListener('click', function () {
        if (answered) return;
        answered = true;
        var right = o.id === q.answerId;
        Array.prototype.forEach.call(list.children, function (c, i) {
          c.disabled = true;
          var oid = q.options[i].id;
          if (oid === q.answerId) c.classList.add('right');
          else if (oid === o.id) c.classList.add('wrong');
        });
        out.appendChild(el('p', { class: right ? 'verdict ok' : 'verdict no', text: right ? 'Correct.' : 'Not this time. The answer is ' + q.answerId + '.' }));
        if (!right && o.misstep) {
          var m = o.misstep;
          var split = el('div', { class: 'split' });
          split.appendChild(el('p', { class: 'k2', text: "Here's where the path split" }));
          if (m.note) split.appendChild(el('p', { text: m.note }));
          if (m.atStep > 0) split.appendChild(stepsList(q.solutionSteps.slice(0, m.atStep), 0, 'steps same'));
          if (m.altSteps && m.altSteps.length) split.appendChild(stepsList(m.altSteps, m.atStep, 'steps alt'));
          split.appendChild(el('a', { class: 'replay', href: opts.appHref || challengeUrl(q.chapterId, q.seed, q.difficulty, true), text: 'Step through your mistake in the app' }));
          out.appendChild(split);
        }
        out.appendChild(el('p', { class: 'k2', text: 'Worked solution' }));
        out.appendChild(stepsList(q.solutionSteps, 0));
        tricksFor(q).forEach(function (t) {
          out.appendChild(el('p', { class: 'trick' }, [el('b', { text: t.title + '. ' }), document.createTextNode(t.body)]));
        });
        if (onDone) onDone(right);
      });
      list.appendChild(b);
    });
    box.appendChild(list);
    box.appendChild(out);
    return box;
  }

  function practice(root) {
    var chapter = root.getAttribute('data-chapter');
    var subtypes = (root.getAttribute('data-subtypes') || '').split(',').filter(Boolean);
    var count = +root.getAttribute('data-count') || 8;
    var level = 1; // Exam standard
    var bar = el('div', { class: 'levels', role: 'group', 'aria-label': 'Difficulty' });
    var score = el('p', { class: 'score', 'aria-live': 'polite' });
    var list = el('div', { class: 'qlist' });
    var again = el('button', { type: 'button', class: 'btn btn-sun', text: 'New questions' });
    LEVELS.forEach(function (L, i) {
      var b = el('button', { type: 'button', class: 'lvl', text: L.name, 'aria-pressed': String(i === level) });
      b.addEventListener('click', function () {
        level = i;
        Array.prototype.forEach.call(bar.children, function (c, j) { c.setAttribute('aria-pressed', String(j === i)); });
        deal();
      });
      bar.appendChild(b);
    });
    again.addEventListener('click', function () { deal(); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); });

    function deal() {
      list.textContent = '';
      var done = 0, right = 0, seen = {};
      score.textContent = count + ' questions. Pick an answer to see the worked solution.';
      // A small bank may hold fewer than `count` items, so repeats are skipped a bounded number of times.
      for (var n = 1, repeats = 0; n <= count; n++) {
        var q = make(chapter, LEVELS[level].d, subtypes);
        if (!q) break;
        if (seen[q.stem]) { n--; if (++repeats > 60) break; continue; }
        seen[q.stem] = 1;
        list.appendChild(card(q, n, function (ok) {
          done++; if (ok) right++;
          score.textContent = right + ' of ' + done + ' right so far' + (done === count ? '. Nice work: try another set or a harder level.' : '.');
        }));
      }
    }
    root.textContent = '';
    root.appendChild(bar);
    root.appendChild(score);
    root.appendChild(list);
    root.appendChild(el('p', { class: 'btns' }, [again]));
    deal();
  }

  // /q/<chapter>/<seed>/ (GitHub Pages serves it through 404.html, which forwards here).
  function challenge(root) {
    var p = new URLSearchParams(location.search);
    var chapter = p.get('c') || '', seed = parseInt(p.get('s') || '', 10), d = parseInt(p.get('d') || '3', 10);
    if (!(d >= 1 && d <= 5)) d = 3;
    var meta = (window.LC_CHAPTERS || {})[chapter];
    var appHref = 'logicubed://q/' + encodeURIComponent(chapter) + '/' + (seed || '') + (d !== 3 ? '?d=' + d : '');
    var q = meta && seed > 0 ? make(chapter, d, null, seed) : null;
    root.textContent = '';
    if (!q) {
      root.appendChild(el('h1', { text: 'That challenge link is not quite right' }));
      root.appendChild(el('p', { class: 'lede', text: 'Try the free practice questions instead, or get the app.' }));
      root.appendChild(el('p', { class: 'btns' }, [el('a', { class: 'btn btn-sun', href: '/practice/', text: 'Free practice' })]));
      return;
    }
    if (!readsAsText(q)) {
      root.appendChild(el('h1', { text: 'This one is a figure' }));
      root.appendChild(el('p', { class: 'meta', text: meta.title }));
      root.appendChild(el('p', { class: 'lede', text: 'It needs the pictures, so open it in the LogiCubed app.' }));
      root.appendChild(el('p', { class: 'btns' }, [
        el('a', { class: 'btn btn-sun', href: appHref, text: 'Open in LogiCubed' }),
        el('a', { class: 'btn btn-line', href: IOS, text: 'Get it on the App Store' }),
      ]));
      return;
    }
    document.title = meta.title + ' challenge | LogiCubed';
    var mine = p.get('m') === '1';
    root.appendChild(el('h1', { text: mine ? 'Step through it in the app' : 'Can you solve it?' }));
    root.appendChild(el('p', { class: 'meta', text: (mine ? 'Your question, ' : 'A friend challenged you, ') + meta.title }));
    var after = el('div', { class: 'cta-after', hidden: '' });
    root.appendChild(card(q, 1, function () { after.hidden = false; }, { appHref: appHref }));
    after.appendChild(el('p', { text: 'Send one back, or step through your answer, in the LogiCubed app.' }));
    root.appendChild(after);
    var btns = el('p', { class: 'btns' }, [
      el('a', { class: 'btn btn-sun', href: appHref, text: 'Open in LogiCubed' }),
      el('a', { class: 'btn btn-line', href: IOS, text: 'Get it on the App Store' }),
      el('a', { class: 'btn btn-line', href: '/practice/' + chapter + '/', text: 'More ' + meta.title + ' practice' }),
    ]);
    root.appendChild(btns);
    root.appendChild(el('p', { class: 'small', text: 'The Android app is coming soon to Google Play.' }));
  }

  document.querySelectorAll('[data-practice]').forEach(practice);
  document.querySelectorAll('[data-challenge]').forEach(challenge);
})();
