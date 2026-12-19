/* ==========================================================================
   UnderwritePro - Application Timeline Tracking Module
   ========================================================================== */

(function (global) {
  'use strict';

  const TimelineService = {
    addEvent(applicationId, eventName, description, userOverride = null) {
      if (!applicationId) return null;
      const session = global.StorageService.getSession();
      const responsibleUser = userOverride || (session && session.fullName) || 'System Underwriter';

      const eventObj = {
        id: global.StorageService.generateUniqueId('TL-', 'timeline', 'id', 1001),
        applicationId,
        eventName,
        timestamp: new Date().toISOString(),
        user: responsibleUser,
        description
      };

      global.StorageService.addRecord('timeline', eventObj);
      return eventObj;
    },

    getEventsForApplication(applicationId) {
      return global.StorageService
        .getCollection('timeline')
        .filter((ev) => ev.applicationId === applicationId)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    },

    deleteEventsForApplication(applicationId) {
      const remaining = global.StorageService
        .getCollection('timeline')
        .filter((ev) => ev.applicationId !== applicationId);
      global.StorageService.setCollection('timeline', remaining);
    },

    renderTimelineHtml(applicationId) {
      const events = this.getEventsForApplication(applicationId);
      if (!events.length) {
        return `
          <div class="empty-state" style="padding:24px 12px;">
            <h4>No Timeline Events Recorded Yet</h4>
            <p>Operations performed on this application will appear here chronologically.</p>
          </div>
        `;
      }

      return `
        <div class="timeline">
          ${events.map((ev) => `
            <div class="timeline-item">
              <span class="timeline-dot"></span>
              <div class="timeline-head">
                <span class="timeline-event">${global.AppUtils.escapeHtml(ev.eventName)}</span>
                <span class="timeline-time">${global.AppUtils.formatDateTime(ev.timestamp)}</span>
              </div>
              <div class="timeline-desc">${global.AppUtils.escapeHtml(ev.description)}</div>
              <div class="timeline-user">Responsible User: ${global.AppUtils.escapeHtml(ev.user)}</div>
            </div>
          `).join('')}
        </div>
      `;
    }
  };

  global.TimelineService = TimelineService;
})(window);
