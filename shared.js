/* FixMyCity HCI Demo — Shared config, storage, Web Audio, Leaflet map & helpers */
(function (global) {
  'use strict';

  // Local organisation & map configuration (one-line change to adapt to another council)
  var ORG_NAME = 'MBSJ';
  var ORG_FULL_NAME = 'Majlis Bandaraya Subang Jaya';
  var MAP_CENTER = [3.0762, 101.5885]; // SS15 Subang Jaya
  var MAP_ZOOM = 16;

  // Report status lifecycle (staff may only advance to the next step — error prevention)
  var STATUS_LIFECYCLE = ['Submitted', 'Verified', 'Assigned', 'In Progress', 'Resolved'];
  var CATEGORIES = ['Pothole', 'Broken Streetlight', 'Blocked Drain', 'Overflowing Bin', 'Water Leak'];
  var URGENCIES = ['Low', 'Medium', 'High'];
  var TEAMS = ['Road Maintenance', 'Lighting', 'Drainage', 'Waste', 'Water'];

  var REPORTS_KEY = 'fmc.reports';
  var NOTIFS_KEY = 'fmc.notifications';
  var AUDIO_KEY = 'fmc.audio';
  var memStore = {};
  var channel = null;
  try { if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel('fmc-sync'); } catch (e) {}

  function readStore(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return key in memStore ? memStore[key] : fallback;
    }
  }

  function writeStore(key, val) {
    memStore[key] = val;
    try { global.localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
    try { if (channel) channel.postMessage({ key: key, ts: Date.now() }); } catch (e) {}
  }

  function hoursAgo(h) { return new Date(Date.now() - h * 3600000).toISOString(); }

  function mkSeed(id, cat, urg, priv, desc, lat, lng, stIdx, team, sup, ageH) {
    var history = [];
    for (var i = 0; i <= stIdx; i++) {
      var h = Math.max(1, ageH - i * 2);
      history.push({ status: STATUS_LIFECYCLE[i], time: hoursAgo(h), note: i === 0 ? 'Reported via Citizen app.' : 'Updated to ' + STATUS_LIFECYCLE[i] + '.' });
    }
    return {
      id: id, category: cat, urgency: urg, privacy: priv, description: desc,
      lat: lat, lng: lng, thumbnail: null, status: STATUS_LIFECYCLE[stIdx],
      assignedTeam: team, supporters: sup, createdAt: hoursAgo(ageH), history: history
    };
  }

  function buildSeedReports() {
    // 8 SS15 Subang Jaya reports within ~450 m; first 3 share one ~150 m grid cell (Hotspot & duplicate demo)
    return [
      mkSeed('#FMC-1041', 'Pothole', 'High', 'Public', 'Deep pothole near SS15/4D junction causing vehicles to swerve.', 3.07610, 101.58830, 0, '', 5, 4),
      mkSeed('#FMC-1042', 'Blocked Drain', 'High', 'Anonymous', 'Storm drain clogged with leaves and plastic; pooling after rain.', 3.07640, 101.58860, 1, 'Drainage', 3, 9),
      mkSeed('#FMC-1043', 'Broken Streetlight', 'Medium', 'Public', 'Two pedestrian lamps flickering near the SS15 LRT walkway.', 3.07580, 101.58810, 2, 'Lighting', 2, 16),
      mkSeed('#FMC-1044', 'Overflowing Bin', 'Low', 'Public', 'Public bin outside shoplots full since morning collection.', 3.07780, 101.58980, 3, 'Waste', 1, 22),
      mkSeed('#FMC-1045', 'Water Leak', 'High', 'Public', 'Clean water seeping from curb meter box onto pavement.', 3.07480, 101.58710, 3, 'Water', 4, 12),
      mkSeed('#FMC-1046', 'Pothole', 'Medium', 'Anonymous', 'Surface crack along service lane behind Jalan SS15/8.', 3.07720, 101.58680, 4, 'Road Maintenance', 2, 48),
      mkSeed('#FMC-1047', 'Broken Streetlight', 'Low', 'Public', 'Park lamp post unlit at corner bench.', 3.07500, 101.59020, 4, 'Lighting', 1, 72),
      mkSeed('#FMC-1048', 'Blocked Drain', 'Medium', 'Public', 'Sand runoff partially blocking roadside grate.', 3.07810, 101.58790, 0, '', 2, 2)
    ];
  }

  function defaultNotifs() {
    return [{ id: 'n-seed-1', reportId: '#FMC-1044', status: 'In Progress', text: '#FMC-1044 is now In Progress', time: hoursAgo(3), read: true }];
  }

  function ensureSeeded() {
    var reports = readStore(REPORTS_KEY, null);
    if (!Array.isArray(reports) || reports.length === 0) { reports = buildSeedReports(); writeStore(REPORTS_KEY, reports); }
    var notifs = readStore(NOTIFS_KEY, null);
    if (!Array.isArray(notifs)) writeStore(NOTIFS_KEY, defaultNotifs());
    return reports;
  }

  function getReports() { return ensureSeeded(); }
  function saveReports(list) { writeStore(REPORTS_KEY, list); }
  function getNotifications() { ensureSeeded(); return readStore(NOTIFS_KEY, []); }
  function saveNotifications(list) { writeStore(NOTIFS_KEY, list); }

  function nextReportId(reports) {
    var maxNum = 1040;
    reports.forEach(function (r) {
      var m = String(r.id || '').match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10));
    });
    return '#FMC-' + (maxNum + 1);
  }

  function resetDemoData() {
    writeStore(REPORTS_KEY, buildSeedReports());
    writeStore(NOTIFS_KEY, defaultNotifs());
  }

  function onSync(handler) {
    global.addEventListener('storage', function (e) {
      if (e.key === REPORTS_KEY || e.key === NOTIFS_KEY) handler(e.key);
    });
    if (channel) {
      channel.addEventListener('message', function (e) {
        if (e.data && (e.data.key === REPORTS_KEY || e.data.key === NOTIFS_KEY)) handler(e.data.key);
      });
    }
  }

  // API: Web Audio API | Figma: Submission Confirmation & Staff Alert Banner | Heuristic: H1 Visibility of System Status
  var audioState = readStore(AUDIO_KEY, { enabled: true, volume: 0.75 });
  var audioCtx = null;
  var bannerEl = null;
  var audioSyncCallbacks = [];

  function ensureAudioCtx() {
    var Ctx = global.AudioContext || global.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended' && audioCtx.resume) audioCtx.resume().catch(function () {});
    return audioCtx;
  }

  function clearBanner() {
    if (!bannerEl) bannerEl = document.getElementById('live-banner-box');
    if (!bannerEl) return;
    bannerEl.textContent = '';
    bannerEl.className = 'banner-box hidden';
  }

  function showBanner(text, level) {
    if (!bannerEl) bannerEl = document.getElementById('live-banner-box');
    if (!bannerEl) return;
    bannerEl.textContent = text + (audioState.enabled ? '' : ' (sound off)');
    bannerEl.className = 'banner-box' + (level ? ' banner-' + level : '');
  }

  function schedulePulse(ctx, freq, start, dur, vol) {
    var osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(Math.max(0.01, vol), start + 0.015);
    gain.gain.linearRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(start); osc.stop(start + dur + 0.01);
  }

  // Urgency-coded oscillator tones: Low 440Hz x1, Medium 660Hz x2, High 880Hz x3
  function playUrgencyTone(urgency, customMessage) {
    var cfg = { Low: [440, 1, 'low'], Medium: [660, 2, 'med'], High: [880, 3, 'high'] }[urgency] || [440, 1, 'low'];
    showBanner(customMessage || (urgency + ' urgency alert - ' + cfg[0] + ' Hz x ' + cfg[1]), cfg[2]);
    if (!audioState.enabled) return;
    var ctx = ensureAudioCtx();
    if (!ctx) return;
    for (var i = 0; i < cfg[1]; i++) {
      schedulePulse(ctx, cfg[0], ctx.currentTime + 0.02 + i * 0.28, 0.20, audioState.volume * 0.35);
    }
  }

  // Status-saved confirmation chime: 523.25 Hz (C5) -> 783.99 Hz (G5)
  function playChime(customMessage) {
    showBanner(customMessage || 'Action saved - chime (523.25 Hz -> 783.99 Hz)', 'low');
    if (!audioState.enabled) return;
    var ctx = ensureAudioCtx();
    if (!ctx) return;
    [523.25, 783.99].forEach(function (freq, idx) {
      schedulePulse(ctx, freq, ctx.currentTime + 0.02 + idx * 0.18, 0.15, audioState.volume * 0.30);
    });
  }

  function syncAllAudioUI() { audioSyncCallbacks.forEach(function (fn) { fn(); }); }

  function bindAudioControls(switchId, sliderId, volLabelId) {
    var sw = document.getElementById(switchId), sl = document.getElementById(sliderId), vl = document.getElementById(volLabelId);
    function syncUI() {
      if (sw) sw.setAttribute('aria-checked', String(!!audioState.enabled));
      if (sl) sl.value = String(Math.round(audioState.volume * 100));
      if (vl) vl.textContent = Math.round(audioState.volume * 100) + '%';
    }
    audioSyncCallbacks.push(syncUI);
    syncUI();
    if (sw) sw.addEventListener('click', function () {
      audioState.enabled = !audioState.enabled;
      writeStore(AUDIO_KEY, audioState);
      syncAllAudioUI();
      if (audioState.enabled) ensureAudioCtx();
      showBanner('Alert sounds ' + (audioState.enabled ? 'enabled' : 'muted'), '');
    });
    if (sl) sl.addEventListener('input', function () {
      audioState.volume = Math.max(0, Math.min(1, Number(sl.value) / 100));
      writeStore(AUDIO_KEY, audioState);
      syncAllAudioUI();
    });
  }

  // Library: Leaflet + OpenStreetMap tiles (offline-safe, OSM attribution required)
  function createMap(containerId, opts) {
    var o = opts || {}, interactive = o.interactive !== false;
    var el = document.getElementById(containerId);
    var wrap = el ? el.closest('.map-wrap') : null;
    var map = L.map(containerId, {
      center: o.center || MAP_CENTER, zoom: o.zoom || MAP_ZOOM, maxZoom: 19,
      dragging: interactive, zoomControl: interactive, scrollWheelZoom: interactive,
      doubleClickZoom: interactive, boxZoom: interactive, keyboard: interactive, touchZoom: interactive
    });
    var tileLoaded = false;
    var tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    });
    tiles.on('tileload', function () { tileLoaded = true; if (wrap) wrap.classList.remove('tiles-offline'); });
    tiles.on('tileerror', function () { if (!tileLoaded && wrap) wrap.classList.add('tiles-offline'); });
    tiles.addTo(map);
    return map;
  }

  function makeUrgencyIcon(urgency, status, isNew, isSelected) {
    var resolved = status === 'Resolved', sz = resolved ? 14 : 20;
    var cls = 'fmc-pin fmc-pin-' + String(urgency || 'Low').toLowerCase() +
      (resolved ? ' fmc-pin-resolved' : '') + (isNew ? ' fmc-pin-arrival' : '') +
      (isSelected ? ' fmc-pin-selected' : '');
    return L.divIcon({ className: '', html: '<div class="' + cls + '"></div>', iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] });
  }

  // Synthetic road photo on Canvas 2D for Demo Mode (labelled simulated)
  function makeSyntheticRoadPhoto() {
    var c = document.createElement('canvas'); c.width = 320; c.height = 200;
    var g = c.getContext('2d');
    g.fillStyle = '#475569'; g.fillRect(0, 0, 320, 200);
    g.fillStyle = '#64748B'; g.fillRect(0, 0, 320, 34);
    g.strokeStyle = '#F8FAFC'; g.lineWidth = 4; g.setLineDash([18, 12]);
    g.beginPath(); g.moveTo(0, 100); g.lineTo(320, 100); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#1E293B'; g.beginPath(); g.ellipse(160, 118, 56, 26, -0.1, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#0F172A'; g.lineWidth = 3; g.stroke();
    g.fillStyle = 'rgba(15,23,42,0.82)'; g.fillRect(10, 162, 210, 28);
    g.fillStyle = '#FFFFFF'; g.font = 'bold 13px sans-serif'; g.fillText('Demo photo (simulated)', 20, 180);
    return c.toDataURL('image/jpeg', 0.6);
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    var R = 6371000, rad = Math.PI / 180;
    var dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtTime(iso) {
    if (!iso) return '-';
    var d = new Date(iso);
    return isNaN(d.getTime()) ? '-' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function urgencyChip(u) {
    var k = u === 'High' ? 'high' : (u === 'Medium' ? 'med' : 'low');
    return '<span class="chip chip-' + k + '">' + escapeHtml(u) + '</span>';
  }

  function statusChip(s) {
    return '<span class="chip chip-' + (s === 'Resolved' ? 'resolved' : 'status') + '">' + escapeHtml(s) + '</span>';
  }

  function populateOrgHeader() {
    document.querySelectorAll('[data-org-short]').forEach(function (el) { el.textContent = ORG_NAME; });
    document.querySelectorAll('[data-org-full]').forEach(function (el) { el.textContent = ORG_FULL_NAME; });
  }

  global.FMC = {
    ORG_NAME: ORG_NAME, ORG_FULL_NAME: ORG_FULL_NAME, MAP_CENTER: MAP_CENTER, MAP_ZOOM: MAP_ZOOM,
    STATUS_LIFECYCLE: STATUS_LIFECYCLE, CATEGORIES: CATEGORIES, URGENCIES: URGENCIES, TEAMS: TEAMS,
    REPORTS_KEY: REPORTS_KEY, NOTIFS_KEY: NOTIFS_KEY,
    getReports: getReports, saveReports: saveReports, getNotifications: getNotifications,
    saveNotifications: saveNotifications, nextReportId: nextReportId, resetDemoData: resetDemoData,
    onSync: onSync, playUrgencyTone: playUrgencyTone, playChime: playChime, showBanner: showBanner,
    clearBanner: clearBanner, unlockAudio: ensureAudioCtx, makeSyntheticRoadPhoto: makeSyntheticRoadPhoto,
    bindAudioControls: bindAudioControls, createMap: createMap, makeUrgencyIcon: makeUrgencyIcon,
    haversineMeters: haversineMeters, escapeHtml: escapeHtml, fmtTime: fmtTime,
    urgencyChip: urgencyChip, statusChip: statusChip, populateOrgHeader: populateOrgHeader
  };
})(window);
