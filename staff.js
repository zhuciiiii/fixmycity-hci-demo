/* FixMyCity HCI Demo — Staff Dashboard (Map, Hotspots, Filters, Live Audio Alerts) */
(function () {
  'use strict';
  var F = window.FMC;
  var $ = function (id) { return document.getElementById(id); };

  var staffMap = null;
  var markerLayer = null;
  var hotspotLayer = null;
  var selectedId = null;
  var knownReportIds = {};
  var flashIds = {};
  var autoSimTimer = null;
  var urgRank = { High: 3, Medium: 2, Low: 1 };

  function getFilteredReports() {
    var cat = $('f-category').value, urg = $('f-urgency').value, st = $('f-status').value;
    var from = $('f-from').value, to = $('f-to').value;
    var list = F.getReports().filter(function (r) {
      if (cat !== 'All' && r.category !== cat) return false;
      if (urg !== 'All' && r.urgency !== urg) return false;
      if (st !== 'All' && r.status !== st) return false;
      var day = (r.createdAt || '').slice(0, 10);
      if (from && day && day < from) return false;
      if (to && day && day > to) return false;
      return true;
    });
    var sort = $('sel-sort').value;
    list.sort(function (a, b) {
      if (sort === 'urg-desc') return (urgRank[b.urgency] || 0) - (urgRank[a.urgency] || 0);
      if (sort === 'urg-asc') return (urgRank[a.urgency] || 0) - (urgRank[b.urgency] || 0);
      if (sort === 'date-asc') return String(a.createdAt).localeCompare(String(b.createdAt));
      return String(b.createdAt).localeCompare(String(a.createdAt));
    });
    return list;
  }

  function renderKPIs(filtered) {
    var counts = {};
    F.STATUS_LIFECYCLE.forEach(function (s) { counts[s] = 0; });
    filtered.forEach(function (r) { if (r.status in counts) counts[r.status]++; });
    $('kpi-grid').innerHTML = F.STATUS_LIFECYCLE.map(function (s) {
      return '<div class="kpi-card" data-kpi-status="' + F.escapeHtml(s) + '">' +
        '<div class="kpi-label">' + F.escapeHtml(s) + '</div>' +
        '<div class="kpi-val">' + counts[s] + '</div></div>';
    }).join('');
  }

  // Library: Leaflet + OSM | Figma: Screen 13 Staff Map | Heuristic: H6 Recognition Rather Than Recall
  function renderMapMarkers(filtered) {
    markerLayer.clearLayers();
    var count = 0;
    filtered.forEach(function (r) {
      if (r.lat == null || r.lng == null) return;
      count++;
      var m = L.marker([r.lat, r.lng], { icon: F.makeUrgencyIcon(r.urgency, r.status, !!flashIds[r.id], r.id === selectedId) });
      m.bindTooltip(r.id + ' · ' + r.category + ' (' + r.urgency + ')');
      m.on('click', function () { selectReport(r.id, false); });
      m.addTo(markerLayer);
    });
    $('map-count-label').textContent = count + ' marker' + (count === 1 ? '' : 's') + ' shown';
    $('staff-map').dataset.markerCount = String(count);
  }

  // Client-side illustrative 150 m grid clustering (FR14 Hotspot Analytics, not BigQuery)
  function renderHotspots(filtered) {
    hotspotLayer.clearLayers();
    var show = $('chk-hotspots').checked;
    $('hotspot-legend').hidden = !show;
    $('staff-map').dataset.hotspotCells = '0';
    if (!show) return;
    var STEP = 0.00135; // ~150 m grid cell
    var cells = {};
    filtered.forEach(function (r) {
      if (r.lat == null || r.lng == null) return;
      var gx = Math.floor(r.lat / STEP), gy = Math.floor(r.lng / STEP), key = gx + ':' + gy;
      if (!cells[key]) cells[key] = { count: 0, lat: (gx + 0.5) * STEP, lng: (gy + 0.5) * STEP };
      cells[key].count++;
    });
    var list = Object.keys(cells).map(function (k) { return cells[k]; });
    var maxCell = null, hotCount = 0;
    list.forEach(function (c) { if (!maxCell || c.count > maxCell.count) maxCell = c; });
    list.forEach(function (c) {
      var isHot = c.count >= 3;
      if (isHot) hotCount++;
      L.circle([c.lat, c.lng], {
        radius: 95,
        color: isHot ? '#DC2626' : '#2563EB',
        weight: isHot ? 2 : 1,
        fillColor: isHot ? '#DC2626' : '#2563EB',
        fillOpacity: isHot ? 0.28 : 0.12
      }).bindPopup(c.count + ' report(s) in this ~150 m cell').addTo(hotspotLayer);
    });
    if (maxCell && maxCell.count >= 3) {
      L.marker([maxCell.lat, maxCell.lng], {
        interactive: false,
        icon: L.divIcon({ className: '', html: '<span class="hotspot-label">Hotspot (' + maxCell.count + ')</span>', iconSize: [90, 22], iconAnchor: [45, 11] })
      }).addTo(hotspotLayer);
    }
    $('staff-map').dataset.hotspotCells = String(hotCount);
  }

  function renderTable(filtered) {
    $('queue-count').textContent = String(filtered.length);
    var tbody = $('reports-tbody');
    if (!filtered.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted">No reports match the current filters.</td></tr>';
      return;
    }
    tbody.innerHTML = filtered.map(function (r) {
      var coords = r.lat != null ? (r.lat.toFixed(4) + ', ' + r.lng.toFixed(4)) : 'None';
      var cls = (r.id === selectedId ? 'selected ' : '') + (flashIds[r.id] ? 'row-flash' : '');
      return '<tr data-id="' + F.escapeHtml(r.id) + '" class="' + cls.trim() + '" tabindex="0">' +
        '<td><strong>' + F.escapeHtml(r.id) + '</strong></td>' +
        '<td>' + F.escapeHtml(r.category) + '</td>' +
        '<td class="small">' + F.escapeHtml(coords) + '</td>' +
        '<td>' + F.urgencyChip(r.urgency) + '</td>' +
        '<td>' + F.statusChip(r.status) + '</td>' +
        '<td>' + (r.supporters || 1) + '</td>' +
        '<td class="small">' + F.fmtTime(r.createdAt) + '</td></tr>';
    }).join('');
  }

  function renderDetail() {
    var report = F.getReports().find(function (r) { return r.id === selectedId; });
    $('resolve-confirm').hidden = true;
    if (!report) { $('detail-empty').hidden = false; $('detail-body').hidden = true; return; }
    $('detail-empty').hidden = true; $('detail-body').hidden = false;
    $('d-id').textContent = report.id + ' · ' + report.category;
    $('d-chips').innerHTML = F.urgencyChip(report.urgency) + ' ' + F.statusChip(report.status);
    $('d-meta').textContent = 'Created ' + F.fmtTime(report.createdAt) + ' · Supporters: ' + (report.supporters || 1);
    $('d-desc').textContent = report.description;
    if (report.thumbnail) { $('d-thumb').src = report.thumbnail; $('d-thumb-wrap').hidden = false; }
    else { $('d-thumb-wrap').hidden = true; }
    $('d-privacy-box').innerHTML = report.privacy === 'Anonymous'
      ? '<strong>Privacy: Anonymous</strong> — Citizen name &amp; profile hidden. Staff contact: <em>Masked relay placeholder</em>.'
      : '<strong>Privacy: Public</strong> — Citizen profile visible (demo resident account).';
    $('d-team').value = report.assignedTeam || '';
    $('d-note').value = '';
    var idx = F.STATUS_LIFECYCLE.indexOf(report.status);
    var nextStatus = idx >= 0 && idx < F.STATUS_LIFECYCLE.length - 1 ? F.STATUS_LIFECYCLE[idx + 1] : null;
    var btn = $('btn-advance');
    if (nextStatus) {
      btn.disabled = false;
      btn.textContent = 'Move to ' + nextStatus;
      btn.dataset.nextStatus = nextStatus;
    } else {
      btn.disabled = true;
      btn.textContent = 'Already Resolved';
      btn.dataset.nextStatus = '';
    }
    $('d-history').innerHTML = (report.history || []).map(function (h, i, arr) {
      var cls = i === arr.length - 1 ? 'current' : 'done';
      var badge = h.type === 'citizen update' ? ' <span class="chip chip-med">Citizen update</span>' : '';
      var img = h.thumbnail ? '<div style="margin-top:6px;"><img src="' + h.thumbnail + '" class="thumb-img" style="max-height:90px;" alt="Citizen update photo"></div>' : '';
      return '<li class="' + cls + '"><div><strong>' + F.escapeHtml(h.status) + '</strong>' + badge +
        '<div class="small muted">' + F.escapeHtml(h.note || '') + '</div>' + img +
        '</div><span class="small muted">' + F.fmtTime(h.time) + '</span></li>';
    }).join('');
  }

  function selectReport(id, fly) {
    selectedId = id;
    renderAll();
    if (fly) {
      var r = F.getReports().find(function (x) { return x.id === id; });
      if (r && r.lat != null && r.lng != null) staffMap.flyTo([r.lat, r.lng], 17, { duration: 0.5 });
    }
  }

  // API: Web Storage + Web Audio Chime | Figma: Screen 13 Staff Detail | Heuristic: H5 Error Prevention
  function commitStatusUpdate(nextStatus) {
    var reports = F.getReports();
    var target = reports.find(function (r) { return r.id === selectedId; });
    if (!target) return;
    var now = new Date().toISOString();
    var note = $('d-note').value.trim() || ('Status moved to ' + nextStatus + ' by staff.');
    target.status = nextStatus;
    target.assignedTeam = $('d-team').value;
    target.history.push({ status: nextStatus, time: now, note: note });
    F.saveReports(reports);
    var notifs = F.getNotifications();
    notifs.unshift({ id: 'n-' + Date.now(), reportId: target.id, status: nextStatus, text: target.id + ' is now ' + nextStatus, time: now, read: false });
    F.saveNotifications(notifs);
    F.playChime(target.id + ' moved to ' + nextStatus + ' (citizen notified)');
    renderAll();
  }

  function announceIncoming(report) {
    var toneMap = { Low: '440 Hz x 1', Medium: '660 Hz x 2', High: '880 Hz x 3' };
    flashIds[report.id] = true;
    F.playUrgencyTone(report.urgency, 'New ' + report.urgency + ' urgency report ' + report.id + ' - ' + (toneMap[report.urgency] || '440 Hz x 1'));
    setTimeout(function () { delete flashIds[report.id]; renderAll(); }, 4500);
  }

  function simulateReport() {
    var reports = F.getReports(), id = F.nextReportId(reports), now = new Date().toISOString();
    var cat = F.CATEGORIES[Math.floor(Math.random() * F.CATEGORIES.length)];
    var urg = F.URGENCIES[Math.floor(Math.random() * F.URGENCIES.length)];
    var lat = F.MAP_CENTER[0] + (Math.random() - 0.5) * 0.004;
    var lng = F.MAP_CENTER[1] + (Math.random() - 0.5) * 0.004;
    var rec = {
      id: id, category: cat, urgency: urg, privacy: Math.random() > 0.5 ? 'Public' : 'Anonymous',
      description: 'Simulated incoming ' + cat.toLowerCase() + ' report in SS15 Subang Jaya.',
      lat: Number(lat.toFixed(5)), lng: Number(lng.toFixed(5)), thumbnail: null,
      status: F.STATUS_LIFECYCLE[0], assignedTeam: '', supporters: 1, createdAt: now,
      history: [{ status: F.STATUS_LIFECYCLE[0], time: now, note: 'Simulated live report.' }]
    };
    reports.unshift(rec);
    knownReportIds[rec.id] = true;
    F.saveReports(reports);
    announceIncoming(rec);
    renderAll();
  }

  function renderAll() {
    var filtered = getFilteredReports();
    if (selectedId && !filtered.some(function (r) { return r.id === selectedId; })) selectedId = null;
    renderKPIs(filtered);
    renderMapMarkers(filtered);
    renderHotspots(filtered);
    renderTable(filtered);
    renderDetail();
  }

  function init() {
    F.populateOrgHeader();
    F.bindAudioControls('audio-switch', 'audio-volume', 'audio-vol-label');
    function fillSelect(id, opts) {
      opts.forEach(function (v) { var o = document.createElement('option'); o.value = v.val !== undefined ? v.val : v; o.textContent = v.label || v; $(id).appendChild(o); });
    }
    fillSelect('f-category', ['All'].concat(F.CATEGORIES));
    fillSelect('f-urgency', ['All'].concat(F.URGENCIES));
    fillSelect('f-status', ['All'].concat(F.STATUS_LIFECYCLE));
    fillSelect('d-team', [{ val: '', label: 'Unassigned' }].concat(F.TEAMS));

    staffMap = F.createMap('staff-map');
    hotspotLayer = L.layerGroup().addTo(staffMap);
    markerLayer = L.layerGroup().addTo(staffMap);

    var initial = F.getReports();
    initial.forEach(function (r) { knownReportIds[r.id] = true; });
    if (initial.length) selectedId = initial[0].id;
    renderAll();
    setTimeout(function () { staffMap.invalidateSize(); }, 80);

    ['f-category', 'f-urgency', 'f-status', 'f-from', 'f-to', 'sel-sort', 'chk-hotspots'].forEach(function (id) {
      $(id).addEventListener('change', renderAll);
    });
    $('btn-clear-filters').addEventListener('click', function () {
      $('f-category').value = 'All'; $('f-urgency').value = 'All'; $('f-status').value = 'All';
      $('f-from').value = ''; $('f-to').value = ''; renderAll();
    });
    $('reports-tbody').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-id]'); if (tr) selectReport(tr.dataset.id, true);
    });
    $('reports-tbody').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var tr = e.target.closest('tr[data-id]'); if (tr) { e.preventDefault(); selectReport(tr.dataset.id, true); }
    });
    $('btn-advance').addEventListener('click', function () {
      var next = $('btn-advance').dataset.nextStatus;
      if (!next) return;
      if (next === 'Resolved') { $('resolve-confirm').hidden = false; $('btn-confirm-resolve').focus(); return; }
      commitStatusUpdate(next);
    });
    $('btn-confirm-resolve').addEventListener('click', function () { $('resolve-confirm').hidden = true; commitStatusUpdate('Resolved'); });
    $('btn-cancel-resolve').addEventListener('click', function () { $('resolve-confirm').hidden = true; });
    $('btn-simulate').addEventListener('click', simulateReport);
    $('chk-autosim').addEventListener('change', function () {
      clearInterval(autoSimTimer);
      if ($('chk-autosim').checked) autoSimTimer = setInterval(simulateReport, 8000);
    });
    function resetAllStaff(preserveFreshCitizen) {
      var preserved = null;
      if (preserveFreshCitizen) {
        preserved = F.getReports().find(function (r) {
          var m = String(r.id || '').match(/(\d+)$/);
          return m && parseInt(m[1], 10) > 1048 && r.status === F.STATUS_LIFECYCLE[0];
        }) || null;
      }
      F.resetDemoData();
      if (preserved) { var list = F.getReports(); list.unshift(preserved); F.saveReports(list); }
      knownReportIds = {};
      var seeded = F.getReports(); seeded.forEach(function (r) { knownReportIds[r.id] = true; });
      selectedId = seeded[0] ? seeded[0].id : null;
      $('f-category').value = 'All'; $('f-urgency').value = 'All'; $('f-status').value = 'All';
      $('f-from').value = ''; $('f-to').value = ''; $('chk-hotspots').checked = false;
      F.showBanner('Demo data reset to seeded SS15 Subang Jaya reports.', 'low');
      renderAll();
    }
    $('btn-reset').addEventListener('click', function () { resetAllStaff(false); });

    // Live cross-tab sync from Citizen app via storage event / BroadcastChannel
    F.onSync(function (key) {
      if (key !== F.REPORTS_KEY) return;
      var current = F.getReports();
      current.forEach(function (r) {
        if (!knownReportIds[r.id]) { knownReportIds[r.id] = true; announceIncoming(r); }
      });
      renderAll();
    });

    // Expose real hooks for Staff Demo Mode
    window.FMC_STAFF = {
      resetAll: resetAllStaff,
      ensureIncomingDemoReport: function () {
        var existing = F.getReports().find(function (r) {
          var m = String(r.id || '').match(/(\d+)$/);
          return m && parseInt(m[1], 10) > 1048 && r.status === F.STATUS_LIFECYCLE[0];
        });
        if (existing) { announceIncoming(existing); renderAll(); return existing.id; }
        var reports = F.getReports(), id = F.nextReportId(reports), now = new Date().toISOString();
        var rec = {
          id: id, category: 'Pothole', urgency: 'High', privacy: 'Anonymous',
          description: 'Deep pothole near SS15 main crossing causing traffic hazard.',
          lat: 3.07625, lng: 101.58845, thumbnail: F.makeSyntheticRoadPhoto(),
          status: F.STATUS_LIFECYCLE[0], assignedTeam: '', supporters: 1, createdAt: now,
          history: [{ status: F.STATUS_LIFECYCLE[0], time: now, note: 'Report submitted by citizen.' }]
        };
        reports.unshift(rec); knownReportIds[rec.id] = true; F.saveReports(reports);
        announceIncoming(rec); renderAll();
        return rec.id;
      }
    };
  }

  document.addEventListener('DOMContentLoaded', init);
})();
