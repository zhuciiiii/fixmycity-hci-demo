/* FixMyCity HCI Demo — Staff Dashboard Scripted Walkthrough (~64 s at 1x) */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    if (typeof window.initFixMyCityDemo !== 'function') return;

    window.initFixMyCityDemo({
      playLabel: '▶ Play staff demo',
      onReset: function () {
        if (window.FMC_STAFF) window.FMC_STAFF.resetAll(true);
      },
      steps: [
        {
          target: '#staff-map', action: 'fn', simulated: true, waitMs: 4500,
          caption: 'Receiving live High urgency report via shared storage: plays 880 Hz x 3 alert tone.',
          api: 'Web Audio API + Web Storage', fr: 'FR13', nielsen: 'Visibility of system status',
          run: function (ctx) {
            if (window.FMC_STAFF) ctx.reportId = window.FMC_STAFF.ensureIncomingDemoReport();
          }
        },
        {
          target: function (ctx) { return 'tr[data-id="' + ctx.reportId + '"]'; }, action: 'click', waitMs: 4000,
          caption: 'Selecting the incoming report flies the map to its location and opens the detail panel.',
          api: 'Leaflet + OSM', fr: 'FR13', nielsen: 'Recognition rather than recall'
        },
        {
          target: '#f-urgency', action: 'select', value: 'High', waitMs: 3800,
          caption: 'Filtering by High urgency updates the queue, map markers, and KPI cards together.',
          api: 'Synchronised Views', fr: 'FR13', nielsen: 'Consistency and standards'
        },
        {
          target: '#btn-clear-filters', action: 'click', waitMs: 3000,
          caption: 'Clearing filters restores all reports across the table, map, and KPIs.',
          api: 'Filter Controls', fr: 'FR13', nielsen: 'User control and freedom'
        },
        {
          target: '#chk-hotspots', action: 'check', checked: true, waitMs: 4500,
          caption: 'Enabling client-side 150 m Hotspots highlights clusters of 3+ reports and shows the legend.',
          api: 'Leaflet Overlay', fr: 'FR14', nielsen: 'Aesthetic and minimalist design'
        },
        {
          target: '#chk-hotspots', action: 'check', checked: false, waitMs: 2800,
          caption: 'Turning Hotspots off to focus on individual report triage.',
          api: 'Leaflet Overlay', fr: 'FR14', nielsen: 'User control and freedom'
        },
        {
          target: function (ctx) { return 'tr[data-id="' + ctx.reportId + '"]'; }, action: 'click', waitMs: 2200,
          caption: 'Ensuring the incoming report is selected in the staff detail panel.',
          api: 'Staff Queue', fr: 'FR13', nielsen: 'Visibility of system status'
        },
        {
          target: '#d-team', action: 'select', value: 'Road Maintenance', waitMs: 3000,
          caption: 'Assigning the pothole report to the Road Maintenance team.',
          api: 'Workflow Controls', fr: 'FR13', nielsen: 'Match between system and real world'
        },
        {
          target: '#d-note', action: 'type', value: 'Verified on site; road crew dispatched.', waitMs: 3500,
          caption: 'Adding an inspection note to be recorded in the status history timeline.',
          api: 'Web Storage', fr: 'FR13', nielsen: 'Visibility of system status'
        },
        {
          target: '#btn-advance', action: 'click', waitMs: 3800,
          caption: 'Moving report to Verified: plays chime, updates KPIs, and notifies the citizen.',
          api: 'Web Audio API + Web Storage', fr: 'FR10', nielsen: 'Visibility of system status'
        },
        {
          target: '#btn-advance', action: 'click', waitMs: 3800,
          caption: 'Advancing to Assigned (strict step-by-step lifecycle prevents skipping stages).',
          api: 'Web Audio API + Web Storage', fr: 'FR13', nielsen: 'Error prevention'
        },
        {
          target: '#btn-advance', action: 'click', waitMs: 3800,
          caption: 'Advancing to In Progress with live KPI update and citizen notification.',
          api: 'Web Audio API + Web Storage', fr: 'FR10', nielsen: 'Visibility of system status'
        },
        {
          target: '#btn-advance', action: 'click', waitMs: 4000,
          caption: 'Moving to Resolved triggers an in-page confirmation step (no browser confirm dialog).',
          api: 'In-Page Confirmation', fr: 'FR13', nielsen: 'Error prevention'
        },
        {
          target: '#btn-confirm-resolve', action: 'click', waitMs: 4200,
          caption: 'Confirmed Resolved: chime plays, Resolved KPI increments, and marker turns grey.',
          api: 'Web Audio API + Web Storage', fr: 'FR13', nielsen: 'Visibility of system status'
        },
        {
          target: '#kpi-grid', action: 'fn', waitMs: 4500,
          caption: 'A notification was created for the citizen. Check the Notifications tab on the citizen page.',
          api: 'Web Storage', fr: 'FR10', nielsen: 'Visibility of system status',
          run: function () {}
        }
      ]
    });
  });
})();
