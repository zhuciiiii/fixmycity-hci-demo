/* FixMyCity HCI Demo — Citizen App Scripted Walkthrough (~66 s at 1x) */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof window.initFixMyCityDemo !== 'function') return;

    window.initFixMyCityDemo({
      playLabel: '▶ Play citizen demo',
      onReset: function () {
        if (window.FMC_CITIZEN) window.FMC_CITIZEN.resetAll();
      },
      steps: [
        {
          target: '#tab-report', action: 'click', waitMs: 2500,
          caption: 'Opening the guided Report flow on the mobile-first Citizen app.',
          api: 'HTML5 UI', fr: 'FR01', nielsen: 'Consistency and standards'
        },
        {
          target: '#btn-take-photo', action: 'fn', simulated: true, waitMs: 4500,
          caption: 'Simulated camera input. The real camera is in the API Lab.',
          api: 'MediaDevices + Canvas 2D', fr: 'FR01', nielsen: 'Error prevention',
          run: function () {
            if (window.FMC_CITIZEN && window.FMC) {
              window.FMC_CITIZEN.applyPhotoDataUrl(window.FMC.makeSyntheticRoadPhoto(), 'Demo photo (simulated) captured via Canvas 2D.');
            }
          }
        },
        {
          target: '#btn-step1-next', action: 'click', waitMs: 3000,
          caption: 'Continuing to Step 2: Location and issue details.',
          api: 'Leaflet + OSM', fr: 'FR03', nielsen: 'Visibility of system status'
        },
        {
          target: '#btn-locate', action: 'fn', simulated: true, waitMs: 4500,
          caption: 'Simulated position. The real Geolocation API is in the API Lab.',
          api: 'Geolocation API', fr: 'FR03', nielsen: 'Visibility of system status',
          run: function () {
            if (window.FMC_CITIZEN) window.FMC_CITIZEN.applyGeolocationPosition(3.07625, 101.58845, 24);
          }
        },
        {
          target: '#btn-step2-next', action: 'click', waitMs: 4500,
          caption: 'Testing form validation: empty category and description are blocked with inline errors.',
          api: 'ARIA Live Validation', fr: 'FR04', nielsen: 'Error prevention'
        },
        {
          target: '#sel-category', action: 'select', value: 'Pothole', waitMs: 3000,
          caption: 'Selecting issue category: Pothole.',
          api: 'Form Controls', fr: 'FR04', nielsen: 'Recognition rather than recall'
        },
        {
          target: '#urgency-group button[data-urgency="High"]', action: 'click', waitMs: 2500,
          caption: 'Setting urgency level to High (maps to 880 Hz x 3 alert tone).',
          api: 'Visual + Audio Coding', fr: 'FR04', nielsen: 'Match between system and real world'
        },
        {
          target: '#privacy-group button[data-privacy="Anonymous"]', action: 'click', waitMs: 2500,
          caption: 'Selecting Anonymous privacy so citizen identity is hidden on the Staff dashboard.',
          api: 'Privacy Toggle', fr: 'FR05', nielsen: 'User control and freedom'
        },
        {
          target: '#txt-desc', action: 'fn', simulated: true, waitMs: 4500,
          caption: 'Simulated speech. The real Web Speech API is in the API Lab.',
          api: 'Web Speech API', fr: 'FR04', nielsen: 'Flexibility and efficiency of use',
          run: async function (_ctx, helpers) {
            if (!window.FMC_CITIZEN) return;
            window.FMC_CITIZEN.showSpeechSim('Deep pothole near SS15...', '', true);
            await helpers.waitMs(900);
            var el = document.getElementById('txt-desc');
            await helpers.typeText(el, 'Deep pothole near SS15 main crossing causing traffic hazard.');
            window.FMC_CITIZEN.showSpeechSim('', el.value, false);
          }
        },
        {
          target: '#btn-step2-next', action: 'click', waitMs: 4500,
          caption: 'Checking for existing Pothole reports within a 150 m Haversine radius.',
          api: 'Leaflet + Haversine', fr: 'FR06', nielsen: 'Error prevention'
        },
        {
          target: '#btn-step3-next', action: 'click', waitMs: 3500,
          caption: 'Nearby seeded match shown; continuing as a distinct report.',
          api: 'Duplicate Check', fr: 'FR07', nielsen: 'Recognition rather than recall'
        },
        {
          target: '#review-body button[data-jump="2"]', action: 'click', waitMs: 3000,
          caption: 'Clicking Edit on Location jumps back to Step 2 while keeping all entered data.',
          api: 'Guided Flow', fr: 'FR08', nielsen: 'User control and freedom'
        },
        {
          target: '#btn-step2-next', action: 'click', waitMs: 3000,
          caption: 'Pressing Continue returns directly to Check & Submit with all data intact.',
          api: 'Guided Flow', fr: 'FR08', nielsen: 'User control and freedom'
        },
        {
          target: '#btn-submit-report', action: 'click', waitMs: 5000,
          caption: 'Submitting report: generates #FMC reference, syncs to Staff, and plays 880 Hz x 3 tone.',
          api: 'Web Audio API + Web Storage', fr: 'FR08', nielsen: 'Visibility of system status'
        },
        {
          target: '#tab-my', action: 'click', waitMs: 4500,
          caption: 'Viewing My Reports with the 5-stage live status timeline and location map.',
          api: 'Web Storage + Leaflet', fr: 'FR09', nielsen: 'Visibility of system status'
        },
        {
          target: '#tab-notifs', action: 'click', waitMs: 5000,
          caption: 'Now play the staff demo on the staff page (open it in another window to see live updates).',
          api: 'Web Audio API + Web Storage', fr: 'FR10', nielsen: 'Visibility of system status'
        }
      ]
    });
  });
})();
