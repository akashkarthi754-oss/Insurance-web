/* ==========================================================================
   UnderwritePro - In-App Notifications Module
   ========================================================================== */

(function (global) {
  'use strict';

  const TYPE_LABELS = {
    new_application: { label: 'New Application', badge: 'badge-submitted' },
    pending_review: { label: 'Pending Review', badge: 'badge-pending' },
    missing_documents: { label: 'Missing Document', badge: 'badge-more-info' },
    high_risk: { label: 'High / Critical Risk', badge: 'badge-risk-critical' },
    senior_referral: { label: 'Senior Referral', badge: 'badge-under-review' },
    approval: { label: 'Approved', badge: 'badge-approved' },
    policy_issued: { label: 'Policy Issued', badge: 'badge-cyan' },
    info: { label: 'System Update', badge: 'badge-cyan' }
  };

  const NotificationService = {
    getAll() {
      return global.StorageService
        .getCollection('notifications')
        .slice()
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },

    getUnreadCount() {
      return this.getAll().filter((n) => !n.read).length;
    },

    push(type, title, message, applicationId = null) {
      const record = {
        id: global.StorageService.generateUniqueId('NTF-', 'notifications', 'id', 1001),
        type: TYPE_LABELS[type] ? type : 'info',
        title,
        message,
        applicationId,
        read: false,
        createdAt: new Date().toISOString()
      };
      global.StorageService.addRecord('notifications', record);
      this.renderBadgeAndPopover();
      return record;
    },

    markRead(id) {
      global.StorageService.updateRecord('notifications', id, { read: true });
      this.renderBadgeAndPopover();
    },

    markAllRead() {
      const all = global.StorageService.getCollection('notifications').map((n) => ({ ...n, read: true }));
      global.StorageService.setCollection('notifications', all);
      this.renderBadgeAndPopover();
    },

    remove(id) {
      global.StorageService.deleteRecord('notifications', id);
      this.renderBadgeAndPopover();
    },

    removeForApplication(applicationId) {
      const filtered = global.StorageService
        .getCollection('notifications')
        .filter((n) => n.applicationId !== applicationId);
      global.StorageService.setCollection('notifications', filtered);
      this.renderBadgeAndPopover();
    },

    renderBadgeAndPopover() {
      const unread = this.getUnreadCount();
      const badgeEl = document.getElementById('notificationCountBadge');
      if (badgeEl) {
        badgeEl.textContent = unread > 99 ? '99+' : String(unread);
        badgeEl.style.display = unread > 0 ? 'inline-flex' : 'none';
      }

      const listEl = document.getElementById('notificationPopoverList');
      if (!listEl) return;

      const items = this.getAll();
      if (!items.length) {
        listEl.innerHTML = `<div class="empty-state" style="padding:28px 14px;"><p>No notifications at this time.</p></div>`;
        return;
      }

      listEl.innerHTML = items.slice(0, 20).map((item) => {
        const meta = TYPE_LABELS[item.type] || TYPE_LABELS.info;
        return `
          <div class="popover-item ${item.read ? '' : 'unread'}" data-notif-id="${item.id}" data-app-id="${item.applicationId || ''}">
            <div style="flex:1;min-width:0;">
              <div class="flex-between mb-1">
                <span class="badge ${meta.badge}">${meta.label}</span>
                <span class="text-muted" style="font-size:0.7rem;">${global.AppUtils.formatRelativeTime(item.createdAt)}</span>
              </div>
              <div class="fw-600" style="font-size:0.84rem;color:var(--text-primary);">${global.AppUtils.escapeHtml(item.title)}</div>
              <div class="text-muted" style="font-size:0.78rem;margin-top:2px;">${global.AppUtils.escapeHtml(item.message)}</div>
            </div>
            <button type="button" class="btn btn-ghost btn-icon" data-delete-notif="${item.id}" title="Dismiss notification" aria-label="Dismiss">&times;</button>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('.popover-item').forEach((row) => {
        row.addEventListener('click', (e) => {
          const delBtn = e.target.closest('[data-delete-notif]');
          if (delBtn) {
            e.stopPropagation();
            this.remove(delBtn.getAttribute('data-delete-notif'));
            return;
          }
          const notifId = row.getAttribute('data-notif-id');
          const appId = row.getAttribute('data-app-id');
          this.markRead(notifId);
          if (appId && global.ApplicationsModule) {
            const pop = document.getElementById('notificationPopover');
            if (pop) pop.classList.remove('open');
            global.AppRouter.navigate('applications');
            global.ApplicationsModule.openDetailsModal(appId);
          }
        });
      });
    }
  };

  global.NotificationService = NotificationService;
})(window);
