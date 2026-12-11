/* FixMyCity HCI Demo — Shared Scripted Demo Mode Player (Part B) */
(function (global) {
  'use strict';

  function parseQuerySpeed() {
    try {
      var m = String(global.location.search || '').match(/[?&]demospeed=(\d+(?:\.\d+)?)/i);
      if (m) { var n = parseFloat(m[1]); if (n > 0) return n; }
    } catch (e) {}
    return null;
  }

  function initDemoMode(config) {
    var steps = config.steps || [];
    var querySpeed = parseQuerySpeed();
    var reducedMotion = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var state = { playing: false, paused: false, idx: -1, speed: querySpeed || 1, runToken: 0, ctx: {}, skipWait: null, resumeWait: null };

    var dock = document.createElement('aside');
    dock.id = 'demo-dock'; dock.className = 'demo-dock'; dock.setAttribute('aria-label', 'Demo mode controls');
    dock.innerHTML =
      '<div class="demo-dock-inner">' +
        '<div class="demo-bar-top">' +
          '<div class="demo-controls">' +
            '<button id="demo-toggle" class="demo-btn" type="button" aria-expanded="false">Demo mode ▸</button>' +
            '<button id="demo-play" class="demo-btn demo-btn-play" type="button">' + config.playLabel + '</button>' +
          '</div>' +
          '<span class="small" style="color:#CBD5E1;">Space: pause/resume · Esc: stop</span>' +
        '</div>' +
        '<div id="demo-body" hidden>' +
          '<div class="demo-controls" style="margin-bottom:8px;">' +
            '<label style="display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;cursor:pointer;">' +
              '<input id="demo-reset-chk" type="checkbox" checked> Reset demo data first' +
            '</label>' +
            '<button id="demo-pause" class="demo-btn" type="button" disabled>Pause</button>' +
            '<button id="demo-next" class="demo-btn" type="button" disabled>Next step</button>' +
            '<button id="demo-stop" class="demo-btn demo-btn-stop" type="button" disabled>Stop</button>' +
            '<label style="display:inline-flex;align-items:center;gap:5px;font-size:0.82rem;">Speed ' +
              '<select id="demo-speed" class="demo-select" aria-label="Demo playback speed">' +
                '<option value="1">1x</option><option value="1.5">1.5x</option><option value="2">2x</option>' +
                (querySpeed && [1, 1.5, 2].indexOf(querySpeed) === -1 ? '<option value="' + querySpeed + '" selected>' + querySpeed + 'x</option>' : '') +
              '</select>' +
            '</label>' +
          '</div>' +
          '<div id="demo-caption-bar" class="demo-caption" aria-live="polite" hidden>' +
            '<div><span id="demo-step-counter" class="demo-step-tag"></span><span id="demo-caption-text"></span></div>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
              '<span id="demo-sim-badge" class="demo-sim-tag" hidden>Simulated input</span>' +
              '<span id="demo-tags" class="demo-meta-tag"></span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dock);

    var blocker = document.createElement('div'); blocker.id = 'demo-blocker'; blocker.className = 'demo-blocker'; blocker.hidden = true;
    document.body.appendChild(blocker);

    var cursor = document.createElement('div'); cursor.id = 'demo-cursor'; cursor.className = 'demo-cursor'; cursor.hidden = true;
    cursor.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M4 2l15 11-7 1.5L9 21 4 2z" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.8"/></svg>';
    document.body.appendChild(cursor);

    var $ = function (id) { return document.getElementById(id); };
    var toggleBtn = $('demo-toggle'), bodyEl = $('demo-body'), playBtn = $('demo-play');
    var pauseBtn = $('demo-pause'), nextBtn = $('demo-next'), stopBtn = $('demo-stop');
    var speedSel = $('demo-speed'), resetChk = $('demo-reset-chk'), capBar = $('demo-caption-bar');

    if (querySpeed) speedSel.value = String(querySpeed);

    function setExpanded(open) {
      bodyEl.hidden = !open;
      toggleBtn.setAttribute('aria-expanded', String(open));
      toggleBtn.textContent = open ? 'Demo mode ▾' : 'Demo mode ▸';
    }

    function clearHighlights() {
      document.querySelectorAll('.demo-highlight').forEach(function (el) { el.classList.remove('demo-highlight'); });
      document.querySelectorAll('.demo-ripple').forEach(function (el) { el.remove(); });
    }

    function cleanupVisuals() {
      blocker.hidden = true; cursor.hidden = true; clearHighlights();
      playBtn.disabled = false; pauseBtn.disabled = true; nextBtn.disabled = true; stopBtn.disabled = true;
      pauseBtn.textContent = 'Pause';
    }

    function stopDemo(keepCaption) {
      state.playing = false; state.paused = false; state.runToken++;
      if (state.resumeWait) { state.resumeWait(); state.resumeWait = null; }
      if (state.skipWait) { state.skipWait(); state.skipWait = null; }
      cleanupVisuals();
      if (!keepCaption) capBar.hidden = true;
    }

    function pauseOrResume() {
      if (!state.playing) return;
      state.paused = !state.paused;
      pauseBtn.textContent = state.paused ? 'Resume' : 'Pause';
      if (!state.paused && state.resumeWait) { state.resumeWait(); state.resumeWait = null; }
    }

    function waitMs(ms, token) {
      var scaled = Math.max(40, Math.round(ms / state.speed));
      return new Promise(function (resolve) {
        var remaining = scaled, start = Date.now(), timer = null;
        function done() {
          clearTimeout(timer); state.skipWait = null; state.resumeWait = null; resolve();
        }
        function tick() {
          if (token !== state.runToken) return done();
          if (state.paused) {
            state.resumeWait = function () { start = Date.now(); tick(); };
            return;
          }
          start = Date.now();
          timer = setTimeout(function () {
            if (state.paused && token === state.runToken) {
              remaining = Math.max(40, remaining - (Date.now() - start));
              tick();
            } else done();
          }, remaining);
        }
        state.skipWait = done;
        tick();
      });
    }

    function moveCursorTo(el, token) {
      if (!el) return Promise.resolve();
      el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      clearHighlights();
      el.classList.add('demo-highlight');
      if (reducedMotion) return waitMs(180, token);
      var rect = el.getBoundingClientRect();
      var cx = Math.round(rect.left + rect.width / 2), cy = Math.round(rect.top + rect.height / 2);
      cursor.hidden = false;
      cursor.style.transform = 'translate(' + cx + 'px,' + cy + 'px)';
      return waitMs(380, token).then(function () {
        if (token !== state.runToken) return;
        var r2 = el.getBoundingClientRect();
        var rip = document.createElement('div'); rip.className = 'demo-ripple';
        rip.style.left = Math.round(r2.left + r2.width / 2) + 'px';
        rip.style.top = Math.round(r2.top + r2.height / 2) + 'px';
        document.body.appendChild(rip);
        setTimeout(function () { rip.remove(); }, 460);
      });
    }

    function typeText(el, text, token) {
      el.focus(); el.value = '';
      var i = 0, stepDelay = Math.max(10, Math.round(45 / state.speed));
      return new Promise(function (resolve) {
        function nextChar() {
          if (token !== state.runToken || i >= text.length) {
            if (token === state.runToken) { el.value = text; el.dispatchEvent(new Event('input', { bubbles: true })); }
            return resolve();
          }
          if (state.paused) { state.resumeWait = nextChar; return; }
          i += state.speed >= 5 ? 6 : 1;
          el.value = text.slice(0, i);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          setTimeout(nextChar, stepDelay);
        }
        nextChar();
      });
    }

    function updateCaption(i, step) {
      capBar.hidden = false;
      $('demo-step-counter').textContent = 'Step ' + (i + 1) + ' of ' + steps.length;
      $('demo-caption-text').textContent = step.caption;
      $('demo-tags').textContent = [step.api, step.fr, step.nielsen].filter(Boolean).join(' · ');
      $('demo-sim-badge').hidden = !step.simulated;
    }

    async function runAll() {
      if (state.playing) return;
      if (global.FMC && global.FMC.unlockAudio) global.FMC.unlockAudio();
      setExpanded(true);
      state.playing = true; state.paused = false; state.ctx = {};
      var token = ++state.runToken;
      playBtn.disabled = true; pauseBtn.disabled = false; nextBtn.disabled = false; stopBtn.disabled = false;
      blocker.hidden = false;

      if (resetChk.checked && typeof config.onReset === 'function') {
        config.onReset(state.ctx);
        await waitMs(300, token);
      }

      for (var i = 0; i < steps.length; i++) {
        if (token !== state.runToken) return;
        state.idx = i;
        var step = steps[i];
        updateCaption(i, step);
        var sel = typeof step.target === 'function' ? step.target(state.ctx) : step.target;
        var el = sel ? document.querySelector(sel) : null;
        if (sel && !el) {
          console.warn('Demo mode: target not found, skipping:', sel);
          continue;
        }
        if (el) await moveCursorTo(el, token);
        if (token !== state.runToken) return;

        try {
          if (step.action === 'click' && el) el.click();
          else if (step.action === 'select' && el) { el.value = step.value; el.dispatchEvent(new Event('change', { bubbles: true })); }
          else if (step.action === 'check' && el) { el.checked = !!step.checked; el.dispatchEvent(new Event('change', { bubbles: true })); }
          else if (step.action === 'type' && el) await typeText(el, step.value || '', token);
          else if (step.action === 'fn' && typeof step.run === 'function') await step.run(state.ctx, { waitMs: function (ms) { return waitMs(ms, token); }, typeText: function (tEl, txt) { return typeText(tEl, txt, token); } });
        } catch (err) {
          console.warn('Demo mode step error (skipped):', err);
        }
        await waitMs(step.waitMs || 2500, token);
      }

      if (token === state.runToken) stopDemo(true);
    }

    toggleBtn.addEventListener('click', function () { setExpanded(bodyEl.hidden); });
    playBtn.addEventListener('click', runAll);
    pauseBtn.addEventListener('click', pauseOrResume);
    nextBtn.addEventListener('click', function () {
      if (!state.playing) return;
      if (state.paused) { state.paused = false; pauseBtn.textContent = 'Pause'; }
      if (state.resumeWait) { state.resumeWait(); state.resumeWait = null; }
      if (state.skipWait) { state.skipWait(); state.skipWait = null; }
    });
    stopBtn.addEventListener('click', function () { stopDemo(false); });
    speedSel.addEventListener('change', function () { state.speed = parseFloat(speedSel.value) || 1; });

    document.addEventListener('keydown', function (e) {
      if (!state.playing) return;
      if (e.key === 'Escape') { e.preventDefault(); stopDemo(false); }
      else if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); pauseOrResume(); }
    });

    global.FMC_DEMO = { start: runAll, stop: function () { stopDemo(false); }, isPlaying: function () { return state.playing; } };
  }

  global.initFixMyCityDemo = initDemoMode;
})(window);
