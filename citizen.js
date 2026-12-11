/* FixMyCity HCI Demo — Citizen App (Web Audio, Geolocation, MediaDevices, Web Speech, WebXR check) */
(function () {
  'use strict';
  var F = window.FMC, $ = function (id) { return document.getElementById(id); };
  var on = function (id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); };

  var draft = { step: 1, thumbnail: null, lat: F.MAP_CENTER[0], lng: F.MAP_CENTER[1], accuracy: null, category: '', urgency: 'Medium', privacy: 'Public', description: '', returnToReview: false };
  var maps = { report: null, dup: null, my: null, lab: null };
  var layers = { reportPin: null, reportAcc: null, reportNearby: null, dupGroup: null, myPin: null, labPin: null, labAcc: null };
  var streams = { main: null, lab: null, dup: null }, speech = { rec: null, timer: null, secs: 0, lang: 'en-MY', labLang: 'en-MY' };
  var knownNotifIds = {}, supportedIds = {}, dupTargetId = null, dupThumb = null;

  function setMsg(id, text, cls) { var el = $(id); if (!el) return; el.textContent = text; el.className = 'status-msg' + (cls ? ' ' + cls : ''); }
  function stopTracks(key, videoId) {
    if (streams[key]) { streams[key].getTracks().forEach(function (t) { t.stop(); }); streams[key] = null; }
    var v = $(videoId); if (v) { v.srcObject = null; v.hidden = true; }
  }
  function resizeToThumb(src, w, h, canvas) {
    var s = Math.min(1, 320 / Math.max(1, w));
    canvas.width = Math.round(w * s); canvas.height = Math.round(h * s);
    canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.6);
  }

  // API: MediaDevices getUserMedia + Canvas 2D | Figma: Screen 01 Photo Capture | Heuristic: H5 Error Prevention
  function startCamera(key, videoId, statusId, onReady) {
    stopTracks(key, videoId);
    if (!window.isSecureContext) return setMsg(statusId, 'Camera requires HTTPS or localhost.', 'err');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return setMsg(statusId, 'Camera unavailable. Use file upload instead.', 'err');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
      streams[key] = stream; var v = $(videoId); v.srcObject = stream; v.hidden = false;
      setMsg(statusId, 'Camera live. Press Capture to save a thumbnail.', 'ok');
      if (onReady) onReady();
    }).catch(function (err) {
      var m = err.name === 'NotAllowedError' ? 'Camera permission denied. Use file upload or skip.' :
        (err.name === 'NotFoundError' ? 'No camera detected. Use file upload or skip.' : 'Camera error: ' + err.message);
      setMsg(statusId, m, 'err');
    });
  }

  // API: Geolocation API | Figma: Screen 02 Location Picker | Heuristic: H1 Visibility of System Status
  function locateUser(statusId, onPos) {
    if (!window.isSecureContext) return setMsg(statusId, 'Geolocation requires HTTPS or localhost.', 'err');
    if (!navigator.geolocation) return setMsg(statusId, 'Geolocation is not supported in this browser.', 'err');
    setMsg(statusId, 'Requesting current location...', '');
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat = pos.coords.latitude, lng = pos.coords.longitude, acc = pos.coords.accuracy || 0;
      setMsg(statusId, 'Located: ' + lat.toFixed(5) + ', ' + lng.toFixed(5) + ' (reported accuracy: ' + Math.round(acc) + ' m)', 'ok');
      onPos(lat, lng, acc);
    }, function (err) {
      var msgs = { 1: 'Location permission denied. Tap map to place pin manually.', 2: 'Position unavailable. Drag pin manually.', 3: 'Location request timed out. Try again or drag pin.' };
      setMsg(statusId, msgs[err.code] || ('Location error: ' + err.message), 'err');
    }, { enableHighAccuracy: true, timeout: 10000 });
  }

  // API: Web Speech API | Figma: Screen 02 Voice Description | Heuristic: H7 Flexibility & Efficiency of Use
  function toggleSpeech(targetId, statusId, btnId, lang, interimId, timerId) {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (speech.rec) { speech.rec.stop(); return; }
    if (!SR) return setMsg(statusId, 'Web Speech API is not supported in this browser. Please type your description.', 'err');
    var rec = new SR(); rec.lang = lang; rec.interimResults = true; rec.continuous = false;
    speech.rec = rec; speech.secs = 0; $(btnId).textContent = 'Stop listening'; setMsg(statusId, 'Listening (' + lang + ')...', 'ok');
    if (timerId) { $(timerId).hidden = false; $(timerId).textContent = 'Listening 00:00'; }
    speech.timer = setInterval(function () { speech.secs++; if (timerId) $(timerId).textContent = 'Listening 00:' + String(speech.secs).padStart(2, '0'); }, 1000);
    rec.onresult = function (ev) {
      var fin = '', inter = '';
      for (var i = ev.resultIndex; i < ev.results.length; i++) {
        if (ev.results[i].isFinal) fin += ev.results[i][0].transcript + ' '; else inter += ev.results[i][0].transcript;
      }
      if (fin) $(targetId).value = ($(targetId).value ? $(targetId).value.trim() + ' ' : '') + fin.trim();
      if (interimId) $(interimId).textContent = inter ? 'Interim: ' + inter : '';
    };
    rec.onerror = function (ev) {
      var m = { 'not-allowed': 'Microphone permission denied.', 'no-speech': 'No speech detected.', network: 'Speech network error.', 'audio-capture': 'No microphone detected.' };
      setMsg(statusId, m[ev.error] || ('Speech error: ' + ev.error), 'err');
    };
    rec.onend = function () {
      clearInterval(speech.timer); speech.rec = null;
      $(btnId).textContent = btnId === 'btn-mic' ? 'Start voice input' : 'Start dictation';
      if (timerId) $(timerId).hidden = true; if (interimId) $(interimId).textContent = '';
      if (!$(statusId).classList.contains('err')) setMsg(statusId, 'Voice input finished.', '');
    };
    try { rec.start(); } catch (e) { setMsg(statusId, 'Could not start speech: ' + e.message, 'err'); speech.rec = null; }
  }

  // API: WebXR Availability Check (FR12 planned for Android ARCore beta) | Heuristic: H5 Error Prevention
  function checkWebXR() {
    try {
      if (!navigator.xr || typeof navigator.xr.isSessionSupported !== 'function') {
        return setMsg('lab-ar-status', 'WebXR not supported', '');
      }
      navigator.xr.isSessionSupported('immersive-ar').then(function (ok) {
        setMsg('lab-ar-status', ok ? 'WebXR AR is available on this device' : 'WebXR AR is not available on this browser/device', ok ? 'ok' : '');
      }).catch(function () { setMsg('lab-ar-status', 'WebXR AR is not available on this browser/device', ''); });
    } catch (e) { setMsg('lab-ar-status', 'WebXR not supported', ''); }
  }

  function applyPhotoDataUrl(dataUrl, msgText) {
    draft.thumbnail = dataUrl;
    $('photo-preview').src = dataUrl; $('photo-preview-wrap').hidden = false;
    $('btn-capture').hidden = true; $('btn-retake').hidden = false; $('btn-remove-photo').hidden = false;
    setMsg('cam-status', msgText || 'Photo captured (thumbnail saved).', 'ok');
  }

  function readFileToCanvas(inputEl, canvasId, onDone) {
    var f = inputEl.files && inputEl.files[0]; if (!f) return;
    var img = new Image(), r = new FileReader();
    r.onload = function (ev) { img.onload = function () { onDone(resizeToThumb(img, img.width, img.height, $(canvasId))); }; img.src = ev.target.result; };
    r.readAsDataURL(f);
  }

  function initReportMap() {
    if (maps.report) return;
    maps.report = F.createMap('report-map');
    layers.reportNearby = L.layerGroup().addTo(maps.report);
    layers.reportPin = L.marker([draft.lat, draft.lng], { draggable: true }).addTo(maps.report);
    layers.reportPin.on('dragend', function () { var ll = layers.reportPin.getLatLng(); setDraftCoords(ll.lat, ll.lng, null, 'Pin moved'); });
    maps.report.on('click', function (e) { setDraftCoords(e.latlng.lat, e.latlng.lng, null, 'Map tapped'); });
  }

  function renderNearbyOnReportMap() {
    if (!layers.reportNearby) return;
    layers.reportNearby.clearLayers();
    F.getReports().forEach(function (r) {
      if (r.lat != null && r.lng != null) {
        L.marker([r.lat, r.lng], { icon: F.makeUrgencyIcon(r.urgency, r.status, false) })
          .bindPopup('<strong>' + F.escapeHtml(r.id) + '</strong><br>' + F.escapeHtml(r.category) + ' (' + F.escapeHtml(r.status) + ')').addTo(layers.reportNearby);
      }
    });
  }

  function setDraftCoords(lat, lng, acc, label) {
    draft.lat = lat; draft.lng = lng; draft.accuracy = acc;
    if (maps.report && layers.reportAcc) { maps.report.removeLayer(layers.reportAcc); layers.reportAcc = null; }
    if (lat == null || lng == null) {
      if (maps.report && layers.reportPin && maps.report.hasLayer(layers.reportPin)) maps.report.removeLayer(layers.reportPin);
      return setMsg('geo-status', 'Coordinates cleared. Set a pin or use current location before continuing.', '');
    }
    $('err-geo').textContent = '';
    if (maps.report) {
      if (!maps.report.hasLayer(layers.reportPin)) layers.reportPin.addTo(maps.report);
      layers.reportPin.setLatLng([lat, lng]); maps.report.setView([lat, lng], 16);
      if (acc && acc > 0) layers.reportAcc = L.circle([lat, lng], { radius: acc, color: '#2563EB', fillOpacity: 0.14 }).addTo(maps.report);
    }
    if (label) setMsg('geo-status', label + ': ' + lat.toFixed(5) + ', ' + lng.toFixed(5), '');
  }

  function clearValidation() {
    $('step2-error-summary').hidden = true; $('step2-error-summary').innerHTML = '';
    ['err-geo', 'err-category', 'err-desc'].forEach(function (id) { $(id).textContent = ''; });
    ['sel-category', 'txt-desc'].forEach(function (id) { $(id).removeAttribute('aria-invalid'); });
  }

  function validateStep2() {
    clearValidation();
    var errs = [], firstFocus = null;
    if (draft.lat == null || draft.lng == null) {
      var m1 = 'Location coordinates are required. Tap the map or use current location.';
      $('err-geo').textContent = m1; errs.push(m1); firstFocus = firstFocus || $('btn-locate');
    }
    if (!$('sel-category').value) {
      var m2 = 'Please select an issue category.';
      $('err-category').textContent = m2; $('sel-category').setAttribute('aria-invalid', 'true'); errs.push(m2); firstFocus = firstFocus || $('sel-category');
    }
    if ($('txt-desc').value.trim().length < 10) {
      var m3 = 'Please enter a description of at least 10 characters.';
      $('err-desc').textContent = m3; $('txt-desc').setAttribute('aria-invalid', 'true'); errs.push(m3); firstFocus = firstFocus || $('txt-desc');
    }
    if (errs.length) {
      $('step2-error-summary').innerHTML = '<strong>Please fix the following before continuing:</strong><ul>' +
        errs.map(function (e) { return '<li>' + F.escapeHtml(e) + '</li>'; }).join('') + '</ul>';
      $('step2-error-summary').hidden = false;
      if (firstFocus) firstFocus.focus();
      return false;
    }
    draft.category = $('sel-category').value; draft.description = $('txt-desc').value.trim();
    return true;
  }

  function syncSegGroup(groupId, attr, val) {
    document.querySelectorAll('#' + groupId + ' .seg-btn').forEach(function (b) {
      var active = b.dataset[attr] === val;
      b.classList.toggle('active', active); b.setAttribute('aria-pressed', String(active));
    });
  }

  function closeDupAddPanel() {
    stopTracks('dup', 'dup-cam-video'); dupTargetId = null; dupThumb = null;
    $('dup-addinfo-panel').hidden = true; $('dup-add-text').value = ''; $('dup-add-err').textContent = '';
    $('dup-thumb-wrap').hidden = true; $('dup-btn-cap').hidden = true; $('dup-btn-rm').hidden = true;
    $('dup-file-photo').value = ''; setMsg('dup-cam-status', 'Optional photo for this update.', '');
  }

  function showStep(n) {
    if (n !== 1) stopTracks('main', 'cam-video');
    if (n !== 3) closeDupAddPanel();
    draft.step = n;
    $('submit-error-box').hidden = true;
    [1, 2, 3, 4].forEach(function (i) {
      $('step-' + i).hidden = (i !== n);
      document.querySelector('[data-step-ind="' + i + '"]').className = 'step-pill' + (i === n ? ' active' : (i < n ? ' done' : ''));
    });
    $('step-done').hidden = (n !== 5);
    if (n === 2) { initReportMap(); renderNearbyOnReportMap(); setTimeout(function () { maps.report.invalidateSize(); }, 60); }
    else if (n === 3) runDuplicateCheck();
    else if (n === 4) renderReview();
  }

  function runDuplicateCheck() {
    draft.category = $('sel-category').value; draft.description = $('txt-desc').value.trim();
    var listEl = $('dup-list'), wrap = $('dup-map-wrap'); listEl.innerHTML = ''; closeDupAddPanel();
    if (draft.lat == null || draft.lng == null) { wrap.hidden = true; return setMsg('dup-summary', 'No coordinates set — duplicate radius check skipped.', ''); }
    wrap.hidden = false;
    if (!maps.dup) { maps.dup = F.createMap('dup-map'); layers.dupGroup = L.layerGroup().addTo(maps.dup); }
    layers.dupGroup.clearLayers();
    L.circle([draft.lat, draft.lng], { radius: 150, color: '#2563EB', fillOpacity: 0.12 }).addTo(layers.dupGroup);
    L.marker([draft.lat, draft.lng]).bindPopup('Your report location').addTo(layers.dupGroup);
    var matches = F.getReports().filter(function (r) {
      return r.category === draft.category && r.lat != null && r.lng != null && F.haversineMeters(draft.lat, draft.lng, r.lat, r.lng) <= 150;
    }).map(function (r) { return { report: r, dist: Math.round(F.haversineMeters(draft.lat, draft.lng, r.lat, r.lng)) }; }).sort(function (a, b) { return a.dist - b.dist; });
    maps.dup.setView([draft.lat, draft.lng], 16); setTimeout(function () { maps.dup.invalidateSize(); }, 60);
    if (!matches.length) return setMsg('dup-summary', 'No existing ' + draft.category + ' reports found within 150 m.', 'ok');
    setMsg('dup-summary', matches.length + ' similar ' + draft.category + ' report(s) found within 150 m.', '');
    matches.forEach(function (m) {
      var r = m.report, done = !!supportedIds[r.id], card = document.createElement('div'); card.className = 'card';
      L.marker([r.lat, r.lng], { icon: F.makeUrgencyIcon(r.urgency, r.status, true) }).bindPopup(F.escapeHtml(r.id) + ' (' + m.dist + ' m)').addTo(layers.dupGroup);
      card.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap;"><strong>' + F.escapeHtml(r.id) + ' · ' + m.dist + ' m away</strong>' + F.statusChip(r.status) + '</div>' +
        (r.thumbnail ? '<img src="' + r.thumbnail + '" class="thumb-img" style="margin-top:6px;max-height:110px;" alt="Existing photo">' : '') +
        '<p class="muted" style="margin:6px 0;">' + F.escapeHtml(r.description) + ' (<span data-sup-count="' + F.escapeHtml(r.id) + '">Supporters: ' + r.supporters + '</span>)</p><div class="btn-row">' +
        '<button type="button" class="btn btn-primary btn-sm" data-support="' + F.escapeHtml(r.id) + '"' + (done ? ' disabled' : '') + '>' + (done ? 'Supported ✓' : 'Support this report') + '</button>' +
        '<button type="button" class="btn btn-sm" data-addinfo="' + F.escapeHtml(r.id) + '">Add info/photo to this report</button></div>';
      listEl.appendChild(card);
    });
  }

  function supportReportInline(reportId, btnEl) {
    if (supportedIds[reportId]) return;
    var reports = F.getReports(), target = reports.find(function (r) { return r.id === reportId; });
    if (!target) return;
    target.supporters = (target.supporters || 1) + 1;
    supportedIds[reportId] = true;
    F.saveReports(reports);
    F.playChime('Supported ' + reportId + ' (supporters: ' + target.supporters + ')');
    if (btnEl) { btnEl.textContent = 'Supported ✓'; btnEl.disabled = true; }
    var sp = document.querySelector('[data-sup-count="' + reportId + '"]');
    if (sp) sp.textContent = 'Supporters: ' + target.supporters;
  }

  function openDupAddPanel(reportId) {
    closeDupAddPanel(); dupTargetId = reportId;
    $('dup-add-title').textContent = 'Add info/photo to ' + reportId;
    $('dup-addinfo-panel').hidden = false; $('dup-add-text').focus();
  }

  function submitDupAddInfo() {
    var txt = $('dup-add-text').value.trim();
    if (!txt && !dupThumb) { $('dup-add-err').textContent = 'Enter a note or attach a photo before submitting.'; $('dup-add-text').focus(); return; }
    var reports = F.getReports(), target = reports.find(function (r) { return r.id === dupTargetId; });
    if (!target) return;
    target.history.push({ status: target.status, type: 'citizen update', time: new Date().toISOString(), note: txt || 'Photo added by citizen.', thumbnail: dupThumb || null });
    if (dupThumb && !target.thumbnail) target.thumbnail = dupThumb;
    F.saveReports(reports);
    F.playChime('Added citizen update to ' + target.id);
    closeDupAddPanel();
  }

  function renderReview() {
    var coords = draft.lat != null ? (draft.lat.toFixed(5) + ', ' + draft.lng.toFixed(5)) : 'Not provided';
    $('review-body').innerHTML = '<div class="status-msg" style="margin-top:0;">' +
      '<p style="margin:4px 0;"><strong>Photo:</strong> ' + (draft.thumbnail ? 'Attached' : 'None') + ' <button type="button" class="btn btn-sm" data-jump="1">Edit</button></p>' +
      (draft.thumbnail ? '<img src="' + draft.thumbnail + '" class="thumb-img" style="max-height:110px;margin:6px 0;" alt="Report photo">' : '') +
      '<p style="margin:4px 0;"><strong>Location:</strong> ' + F.escapeHtml(coords) + ' <button type="button" class="btn btn-sm" data-jump="2">Edit</button></p>' +
      '<p style="margin:4px 0;"><strong>Category:</strong> ' + F.escapeHtml(draft.category) + ' · <strong>Urgency:</strong> ' + F.urgencyChip(draft.urgency) + ' · <strong>Privacy:</strong> ' + F.escapeHtml(draft.privacy) + '</p>' +
      '<p style="margin:4px 0;"><strong>Description:</strong> ' + F.escapeHtml(draft.description) + '</p></div>';
  }

  function submitReport() {
    if (!validateStep2()) { showStep(2); return; }
    if ($('chk-sim-net-err').checked) {
      $('submit-error-box').hidden = false; $('btn-retry-submit').focus();
      F.showBanner('Submission failed (simulated network error). Retry when ready.', 'high');
      return;
    }
    $('submit-error-box').hidden = true;
    var reports = F.getReports(), id = F.nextReportId(reports), now = new Date().toISOString();
    var rec = { id: id, category: draft.category, urgency: draft.urgency, privacy: draft.privacy, description: draft.description,
      lat: draft.lat, lng: draft.lng, thumbnail: draft.thumbnail, status: F.STATUS_LIFECYCLE[0], assignedTeam: '', supporters: 1, createdAt: now,
      history: [{ status: F.STATUS_LIFECYCLE[0], time: now, note: 'Report submitted by citizen.' }] };
    reports.unshift(rec); F.saveReports(reports);
    F.playUrgencyTone(rec.urgency, 'Submitted ' + id + ' (' + rec.urgency + ' urgency)');
    $('done-title').textContent = 'Report Submitted — ' + id;
    $('done-msg').textContent = 'Reference ' + id + ' has been saved and pushed live to the Staff dashboard.';
    showStep(5);
  }

  function focusMyMap(report) {
    if (!maps.my) maps.my = F.createMap('my-map', { interactive: false });
    if (layers.myPin) { maps.my.removeLayer(layers.myPin); layers.myPin = null; }
    if (report && report.lat != null && report.lng != null) {
      layers.myPin = L.marker([report.lat, report.lng], { icon: F.makeUrgencyIcon(report.urgency, report.status, false) }).addTo(maps.my);
      maps.my.setView([report.lat, report.lng], 16);
      $('my-map-caption').textContent = report.id + ' (' + report.lat.toFixed(5) + ', ' + report.lng.toFixed(5) + ')';
    } else $('my-map-caption').textContent = report ? (report.id + ' has no saved coordinates.') : 'No report selected.';
  }

  function renderMyReports() {
    var filter = $('my-status-filter').value, items = F.getReports().filter(function (r) { return filter === 'All' || r.status === filter; });
    if (!items.length) { $('my-reports-list').innerHTML = '<p class="muted">No reports match this status.</p>'; return; }
    $('my-reports-list').innerHTML = items.map(function (r) {
      var cur = F.STATUS_LIFECYCLE.indexOf(r.status);
      var tl = F.STATUS_LIFECYCLE.map(function (st, idx) {
        var h = (r.history || []).find(function (x) { return x.status === st; });
        return '<li class="' + (idx < cur ? 'done' : (idx === cur ? 'current' : '')) + '"><span>' + F.escapeHtml(st) + '</span><span>' + (h ? F.fmtTime(h.time) : 'Pending') + '</span></li>';
      }).join('');
      return '<div class="card" data-focus-id="' + F.escapeHtml(r.id) + '" tabindex="0"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;"><strong>' +
        F.escapeHtml(r.id) + ' · ' + F.escapeHtml(r.category) + '</strong><div>' + F.urgencyChip(r.urgency) + ' ' + F.statusChip(r.status) +
        '</div></div><p class="muted" style="margin:6px 0 4px;">' + F.escapeHtml(r.description) + '</p><ul class="timeline">' + tl + '</ul></div>';
    }).join('');
    focusMyMap(items[0]);
  }

  function renderNotifications(announceNew) {
    var notifs = F.getNotifications(), unread = notifs.filter(function (n) { return !n.read; }).length;
    $('notif-badge').textContent = String(unread); $('notif-badge').hidden = (unread === 0);
    notifs.forEach(function (n) { if (!knownNotifIds[n.id]) { knownNotifIds[n.id] = true; if (announceNew) F.playChime(n.text); } });
    $('notifs-list').innerHTML = notifs.length ? notifs.map(function (n) {
      return '<div class="card" style="' + (n.read ? 'opacity:0.78;' : 'border-color:#93C5FD;') + '"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;">' +
        '<div><strong>' + F.escapeHtml(n.text) + '</strong><div class="small muted">' + F.fmtTime(n.time) + (n.read ? ' · Read' : ' · Unread') + '</div></div>' +
        '<button type="button" class="btn btn-sm" data-toggle-read="' + F.escapeHtml(n.id) + '">' + (n.read ? 'Mark as unread' : 'Mark as read') + '</button></div></div>';
    }).join('') : '<p class="muted">No notifications yet.</p>';
  }

  function switchTab(name) {
    stopTracks('main', 'cam-video'); stopTracks('lab', 'lab-cam-video'); stopTracks('dup', 'dup-cam-video');
    document.querySelectorAll('.tab-btn').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === name)); });
    ['report', 'my', 'notifs', 'lab'].forEach(function (t) { $('panel-' + t).classList.toggle('hidden', t !== name); });
    if (name === 'my') { renderMyReports(); setTimeout(function () { if (maps.my) maps.my.invalidateSize(); }, 60); }
    if (name === 'notifs') renderNotifications(false);
    if (name === 'lab') { if (!maps.lab) maps.lab = F.createMap('lab-geo-map'); checkWebXR(); setTimeout(function () { maps.lab.invalidateSize(); }, 60); }
    if (name === 'report' && draft.step === 2 && maps.report) setTimeout(function () { maps.report.invalidateSize(); }, 60);
    if (name === 'report' && draft.step === 3 && maps.dup) setTimeout(function () { maps.dup.invalidateSize(); }, 60);
  }

  function resetAllCitizen() {
    if (speech.rec) { try { speech.rec.stop(); } catch (e) {} }
    stopTracks('main', 'cam-video'); stopTracks('lab', 'lab-cam-video'); closeDupAddPanel();
    F.resetDemoData(); F.clearBanner();
    knownNotifIds = {}; supportedIds = {};
    draft = { step: 1, thumbnail: null, lat: F.MAP_CENTER[0], lng: F.MAP_CENTER[1], accuracy: null, category: '', urgency: 'Medium', privacy: 'Public', description: '', returnToReview: false };
    $('photo-preview').removeAttribute('src'); $('photo-preview-wrap').hidden = true;
    $('btn-capture').hidden = true; $('btn-retake').hidden = true; $('btn-remove-photo').hidden = true; $('file-photo').value = '';
    setMsg('cam-status', 'Camera idle. You may skip this step.', '');
    $('sel-category').value = ''; $('txt-desc').value = ''; $('speech-interim').textContent = '';
    $('speech-timer').hidden = true; setMsg('speech-status', 'Voice input ready (EN / BM / 中文).', '');
    syncSegGroup('urgency-group', 'urgency', 'Medium'); syncSegGroup('privacy-group', 'privacy', 'Public');
    clearValidation(); $('submit-error-box').hidden = true; $('chk-sim-net-err').checked = false;
    setDraftCoords(F.MAP_CENTER[0], F.MAP_CENTER[1], null, null);
    setMsg('geo-status', 'Pin at 3.07620, 101.58850 (manual default).', '');
    renderNotifications(false); renderMyReports(); if (maps.report) renderNearbyOnReportMap();
    switchTab('report'); showStep(1);
  }

  function bindEvents() {
    F.populateOrgHeader();
    F.bindAudioControls('audio-switch', 'audio-volume', 'audio-vol-label');
    F.bindAudioControls('lab-audio-switch', 'lab-audio-volume', 'lab-audio-vol-label');
    var blankOpt = document.createElement('option'); blankOpt.value = ''; blankOpt.textContent = '-- Select a category --'; $('sel-category').appendChild(blankOpt);
    F.CATEGORIES.forEach(function (c) { var o = document.createElement('option'); o.value = o.textContent = c; $('sel-category').appendChild(o); });
    ['All'].concat(F.STATUS_LIFECYCLE).forEach(function (s) { var o = document.createElement('option'); o.value = o.textContent = s; $('my-status-filter').appendChild(o); });
    document.querySelectorAll('.tab-btn').forEach(function (b) { b.addEventListener('click', function () { switchTab(b.dataset.tab); }); });
    on('btn-reset', 'click', resetAllCitizen);

    on('btn-take-photo', 'click', function () { startCamera('main', 'cam-video', 'cam-status', function () { $('btn-capture').hidden = false; }); });
    on('btn-capture', 'click', function () { var v = $('cam-video'); applyPhotoDataUrl(resizeToThumb(v, v.videoWidth || 320, v.videoHeight || 240, $('cam-canvas'))); stopTracks('main', 'cam-video'); });
    on('btn-retake', 'click', function () { $('photo-preview-wrap').hidden = true; draft.thumbnail = null; startCamera('main', 'cam-video', 'cam-status', function () { $('btn-capture').hidden = false; }); });
    on('btn-remove-photo', 'click', function () { draft.thumbnail = null; $('photo-preview-wrap').hidden = true; $('btn-retake').hidden = true; $('btn-remove-photo').hidden = true; setMsg('cam-status', 'Photo removed.', ''); });
    on('file-photo', 'change', function (e) { readFileToCanvas(e.target, 'cam-canvas', function (url) { applyPhotoDataUrl(url, 'Image uploaded and resized.'); }); });
    on('btn-skip-photo', 'click', function () { showStep(draft.returnToReview ? 4 : 2); draft.returnToReview = false; });
    on('btn-step1-next', 'click', function () { var go = draft.returnToReview ? 4 : 2; draft.returnToReview = false; showStep(go); });

    on('btn-locate', 'click', function () { locateUser('geo-status', function (lat, lng, acc) { setDraftCoords(lat, lng, acc, null); }); });
    on('btn-clear-pin', 'click', function () { setDraftCoords(null, null, null, null); });
    on('sel-category', 'change', function () { if ($('sel-category').value) { $('err-category').textContent = ''; $('sel-category').removeAttribute('aria-invalid'); } });
    on('txt-desc', 'input', function () { if ($('txt-desc').value.trim().length >= 10) { $('err-desc').textContent = ''; $('txt-desc').removeAttribute('aria-invalid'); } });
    on('urgency-group', 'click', function (e) { var b = e.target.closest('button[data-urgency]'); if (b) { draft.urgency = b.dataset.urgency; syncSegGroup('urgency-group', 'urgency', draft.urgency); } });
    on('privacy-group', 'click', function (e) { var b = e.target.closest('button[data-privacy]'); if (b) { draft.privacy = b.dataset.privacy; syncSegGroup('privacy-group', 'privacy', draft.privacy); } });
    document.querySelectorAll('.lang-btn').forEach(function (b) { b.addEventListener('click', function () { speech.lang = b.dataset.lang; document.querySelectorAll('.lang-btn').forEach(function (x) { x.classList.toggle('btn-primary', x === b); }); }); });
    on('btn-mic', 'click', function () { toggleSpeech('txt-desc', 'speech-status', 'btn-mic', speech.lang, 'speech-interim', 'speech-timer'); });
    on('btn-step2-back', 'click', function () { draft.returnToReview = false; showStep(1); });
    on('btn-step2-next', 'click', function () { if (!validateStep2()) return; var go = draft.returnToReview ? 4 : 3; draft.returnToReview = false; showStep(go); });

    on('dup-list', 'click', function (e) {
      var sup = e.target.closest('button[data-support]'); if (sup) supportReportInline(sup.dataset.support, sup);
      var add = e.target.closest('button[data-addinfo]'); if (add) openDupAddPanel(add.dataset.addinfo);
    });
    on('dup-btn-cam', 'click', function () { startCamera('dup', 'dup-cam-video', 'dup-cam-status', function () { $('dup-btn-cap').hidden = false; }); });
    on('dup-btn-cap', 'click', function () {
      var v = $('dup-cam-video'); dupThumb = resizeToThumb(v, v.videoWidth || 320, v.videoHeight || 240, $('dup-cam-canvas'));
      stopTracks('dup', 'dup-cam-video'); $('dup-thumb-preview').src = dupThumb; $('dup-thumb-wrap').hidden = false;
      $('dup-btn-cap').hidden = true; $('dup-btn-rm').hidden = false; setMsg('dup-cam-status', 'Update photo captured.', 'ok');
    });
    on('dup-btn-rm', 'click', function () { dupThumb = null; $('dup-thumb-wrap').hidden = true; $('dup-btn-rm').hidden = true; setMsg('dup-cam-status', 'Photo removed.', ''); });
    on('dup-file-photo', 'change', function (e) { readFileToCanvas(e.target, 'dup-cam-canvas', function (url) { dupThumb = url; $('dup-thumb-preview').src = url; $('dup-thumb-wrap').hidden = false; $('dup-btn-rm').hidden = false; setMsg('dup-cam-status', 'Update image uploaded.', 'ok'); }); });
    on('dup-btn-submit', 'click', submitDupAddInfo);
    on('dup-btn-cancel', 'click', closeDupAddPanel);
    on('btn-step3-back', 'click', function () { showStep(2); }); on('btn-step3-next', 'click', function () { showStep(4); });

    on('review-body', 'click', function (e) { var b = e.target.closest('button[data-jump]'); if (b) { draft.returnToReview = true; showStep(Number(b.dataset.jump)); } });
    on('btn-step4-back', 'click', function () { showStep(3); });
    on('btn-submit-report', 'click', submitReport);
    on('btn-retry-submit', 'click', submitReport);
    on('btn-new-report', 'click', function () {
      draft.thumbnail = null; draft.description = ''; draft.category = ''; draft.returnToReview = false;
      $('sel-category').value = ''; $('txt-desc').value = ''; $('photo-preview-wrap').hidden = true;
      $('btn-retake').hidden = true; $('btn-remove-photo').hidden = true; showStep(1);
    });
    on('btn-go-my', 'click', function () { switchTab('my'); });
    on('my-status-filter', 'change', renderMyReports);
    on('my-reports-list', 'click', function (e) { var c = e.target.closest('[data-focus-id]'); if (c) focusMyMap(F.getReports().find(function (x) { return x.id === c.dataset.focusId; })); });
    on('my-reports-list', 'keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var c = e.target.closest('[data-focus-id]'); if (c) { e.preventDefault(); focusMyMap(F.getReports().find(function (x) { return x.id === c.dataset.focusId; })); } } });
    on('notifs-list', 'click', function (e) {
      var btn = e.target.closest('button[data-toggle-read]'); if (!btn) return;
      var l = F.getNotifications(); l.forEach(function (n) { if (n.id === btn.dataset.toggleRead) n.read = !n.read; });
      F.saveNotifications(l); renderNotifications(false);
    });
    on('btn-mark-all-read', 'click', function () { var l = F.getNotifications(); l.forEach(function (n) { n.read = true; }); F.saveNotifications(l); renderNotifications(false); });

    // API Lab bindings
    on('lab-tone-low', 'click', function () { F.playUrgencyTone('Low'); setMsg('lab-audio-status', 'Played Low: 440 Hz x 1 pulse.', 'ok'); });
    on('lab-tone-med', 'click', function () { F.playUrgencyTone('Medium'); setMsg('lab-audio-status', 'Played Medium: 660 Hz x 2 pulses.', 'ok'); });
    on('lab-tone-high', 'click', function () { F.playUrgencyTone('High'); setMsg('lab-audio-status', 'Played High: 880 Hz x 3 pulses.', 'ok'); });
    on('lab-tone-chime', 'click', function () { F.playChime(); setMsg('lab-audio-status', 'Played Chime: 523.25 Hz -> 783.99 Hz.', 'ok'); });
    on('lab-btn-geo', 'click', function () {
      locateUser('lab-geo-status', function (lat, lng, acc) {
        if (!maps.lab) maps.lab = F.createMap('lab-geo-map');
        if (layers.labPin) maps.lab.removeLayer(layers.labPin); if (layers.labAcc) maps.lab.removeLayer(layers.labAcc);
        layers.labPin = L.marker([lat, lng]).addTo(maps.lab); layers.labAcc = L.circle([lat, lng], { radius: acc, color: '#2563EB', fillOpacity: 0.14 }).addTo(maps.lab);
        $('lab-geo-map').dataset.accuracyRadius = String(layers.labAcc.getRadius()); maps.lab.setView([lat, lng], 16);
      });
    });
    on('lab-cam-start', 'click', function () { startCamera('lab', 'lab-cam-video', 'lab-cam-status', function () { $('lab-cam-cap').hidden = false; $('lab-cam-stop').hidden = false; }); });
    on('lab-cam-cap', 'click', function () {
      var v = $('lab-cam-video'); $('lab-thumb').src = resizeToThumb(v, v.videoWidth || 320, v.videoHeight || 240, $('lab-cam-canvas'));
      $('lab-thumb-wrap').hidden = false; stopTracks('lab', 'lab-cam-video'); $('lab-cam-cap').hidden = true; $('lab-cam-stop').hidden = true; setMsg('lab-cam-status', 'Captured JPEG thumbnail (max 320 px wide).', 'ok');
    });
    on('lab-cam-stop', 'click', function () { stopTracks('lab', 'lab-cam-video'); $('lab-cam-cap').hidden = true; $('lab-cam-stop').hidden = true; setMsg('lab-cam-status', 'Camera stopped.', ''); });
    document.querySelectorAll('.lab-lang-btn').forEach(function (b) { b.addEventListener('click', function () { speech.labLang = b.dataset.lang; document.querySelectorAll('.lab-lang-btn').forEach(function (x) { x.classList.toggle('btn-primary', x === b); }); }); });
    on('lab-speech-btn', 'click', function () { toggleSpeech('lab-speech-out', 'lab-speech-status', 'lab-speech-btn', speech.labLang, null, null); });
    on('lab-ar-recheck', 'click', checkWebXR);
    on('lab-ar-map-btn', 'click', function () { switchTab('report'); showStep(2); });

    F.onSync(function (key) {
      if (key === F.NOTIFS_KEY) renderNotifications(true);
      if (key === F.REPORTS_KEY) { if (!$('panel-my').classList.contains('hidden')) renderMyReports(); if (maps.report) renderNearbyOnReportMap(); }
    });
    renderNotifications(false);

    // Expose real internal hooks for Demo Mode (never separate fake logic)
    window.FMC_CITIZEN = {
      resetAll: resetAllCitizen,
      applyPhotoDataUrl: applyPhotoDataUrl,
      applyGeolocationPosition: function (lat, lng, acc) {
        setMsg('geo-status', 'Located (simulated): ' + lat.toFixed(5) + ', ' + lng.toFixed(5) + ' (reported accuracy: ' + Math.round(acc) + ' m)', 'ok');
        setDraftCoords(lat, lng, acc, null);
      },
      showSpeechSim: function (interim, finalTxt, listening) {
        $('speech-timer').hidden = !listening;
        if (listening) { $('speech-timer').textContent = 'Listening 00:02 (simulated)'; setMsg('speech-status', 'Listening (en-MY, simulated)...', 'ok'); }
        else setMsg('speech-status', 'Simulated voice transcript added.', 'ok');
        $('speech-interim').textContent = interim ? ('Interim: ' + interim) : '';
        if (finalTxt !== null && finalTxt !== undefined) { $('txt-desc').value = finalTxt; $('txt-desc').dispatchEvent(new Event('input', { bubbles: true })); }
      }
    };
  }

  document.addEventListener('DOMContentLoaded', bindEvents);
})();
