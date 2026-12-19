/* ==========================================================================
   UnderwritePro - Application Router, Shared Utilities & Settings Controller
   ========================================================================== */

(function (global) {
  'use strict';

  const VIEW_META = {
    dashboard: {
      title: 'Underwriting Dashboard',
      subtitle: 'Dynamic portfolio KPIs, risk distributions & recent underwriting activity'
    },
    applications: {
      title: 'Application Management',
      subtitle: 'Intake, edit, search, filter, inspect timelines & manage internal notes'
    },
    'risk-assessment': {
      title: 'Risk Assessment Engine',
      subtitle: 'Weighted multi-factor risk scoring and classification (educational model)'
    },
    guidelines: {
      title: 'Underwriting Guidelines',
      subtitle: 'Eligibility standards, thresholds & automated guideline compliance checks'
    },
    decisions: {
      title: 'Decision Management',
      subtitle: 'Record formal approvals, declines, referrals, info requests & counter offers'
    },
    pricing: {
      title: 'Policy Pricing Calculator',
      subtitle: 'Illustrative dynamic premium estimation with base rates, risk loading & discounts'
    },
    policies: {
      title: 'Policy Issuance',
      subtitle: 'Issue, inspect, print and export policies for approved applications'
    },
    documents: {
      title: 'Document Management',
      subtitle: 'Upload, categorize, verify and track supporting application documents'
    },
    reports: {
      title: 'Reports & Analytics',
      subtitle: 'Filterable operational reports with live CSV, PDF and print exports'
    },
    settings: {
      title: 'System & Account Settings',
      subtitle: 'Profile details, appearance theme, model weights & local storage controls'
    }
  };

  const AppUtils = {
    escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    formatCurrency(val) {
      const num = Number(val) || 0;
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: num % 1 === 0 ? 0 : 2
      }).format(num);
    },

    formatDate(dateStr) {
      if (!dateStr) return '—';
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return String(dateStr);
      return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    },

    formatDateTime(isoStr) {
      if (!isoStr) return '—';
      const d = new Date(isoStr);
      if (Number.isNaN(d.getTime())) return String(isoStr);
      return d.toLocaleString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });
    },

    formatRelativeTime(isoStr) {
      if (!isoStr) return '';
      const diffMs = Date.now() - new Date(isoStr).getTime();
      const mins = Math.floor(diffMs / 60000);
      if (mins < 1) return 'Just now';
      if (mins < 60) return `${mins}m ago`;
      const hrs = Math.floor(mins / 60);
      if (hrs < 24) return `${hrs}h ago`;
      const days = Math.floor(hrs / 24);
      if (days < 30) return `${days}d ago`;
      return this.formatDate(isoStr);
    },

    formatFileSize(bytes) {
      const b = Number(bytes) || 0;
      if (b < 1024) return `${b} B`;
      if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
      return `${(b / (1024 * 1024)).toFixed(2)} MB`;
    },

    calculateAge(dobStr) {
      if (!dobStr) return '';
      const dob = new Date(dobStr);
      if (Number.isNaN(dob.getTime())) return '';
      const today = new Date();
      let age = today.getFullYear() - dob.getFullYear();
      const m = today.getMonth() - dob.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
      return Math.max(0, age);
    },

    getRiskLevelFromScore(score) {
      const s = Number(score) || 0;
      if (s <= 25) return 'Low Risk';
      if (s <= 50) return 'Medium Risk';
      if (s <= 75) return 'High Risk';
      return 'Critical Risk';
    },

    getRiskColor(riskLevel) {
      switch (riskLevel) {
        case 'Low Risk': return '#16A34A';
        case 'Medium Risk': return '#EAB308';
        case 'High Risk': return '#F97316';
        case 'Critical Risk': return '#DC2626';
        default: return '#0891B2';
      }
    },

    getStatusBadge(status) {
      const map = {
        'Submitted': 'badge-submitted',
        'Under Review': 'badge-under-review',
        'Pending': 'badge-pending',
        'Approved': 'badge-approved',
        'Declined': 'badge-declined',
        'More Info Required': 'badge-more-info',
        'Active': 'badge-active',
        'Inactive': 'badge-inactive',
        'Expired': 'badge-expired',
        'Cancelled': 'badge-cancelled',
        'Pending Issuance': 'badge-pending',
        'Verified': 'badge-verified',
        'Uploaded': 'badge-submitted',
        'Pending Review': 'badge-pending',
        'Rejected': 'badge-rejected',
        'Additional Document Required': 'badge-more-info'
      };
      const cls = map[status] || 'badge-cyan';
      return `<span class="badge ${cls}"><span class="badge-dot"></span>${this.escapeHtml(status)}</span>`;
    },

    getRiskBadge(riskLevel, score = null) {
      const map = {
        'Low Risk': 'badge-risk-low',
        'Medium Risk': 'badge-risk-medium',
        'High Risk': 'badge-risk-high',
        'Critical Risk': 'badge-risk-critical'
      };
      const cls = map[riskLevel] || 'badge-cyan';
      const label = score !== null && score !== undefined ? `${riskLevel} (${score})` : riskLevel;
      return `<span class="badge ${cls}"><span class="badge-dot"></span>${this.escapeHtml(label)}</span>`;
    },

    showToast(title, message = '', type = 'info') {
      const container = document.getElementById('toastContainer');
      if (!container) return;
      const el = document.createElement('div');
      el.className = `toast toast-${type}`;
      const iconName = type === 'success' ? 'check' : type === 'error' ? 'alert' : 'info';
      el.innerHTML = `
        <span style="color:${type === 'success' ? 'var(--success-green)' : type === 'error' ? 'var(--critical-red)' : 'var(--primary-cyan)'};display:flex;margin-top:2px;">
          ${global.UIcons.icon(iconName, 18)}
        </span>
        <div class="toast-content">
          <strong>${this.escapeHtml(title)}</strong>
          ${message ? `<div>${this.escapeHtml(message)}</div>` : ''}
        </div>
        <button type="button" class="toast-close" aria-label="Close">&times;</button>
      `;
      container.appendChild(el);
      const remove = () => { if (el.parentNode) el.remove(); };
      el.querySelector('.toast-close').addEventListener('click', remove);
      setTimeout(remove, 4200);
    },

    openModal({ title, bodyHtml, footerHtml = '', size = 'lg', onReady = null }) {
      const backdrop = document.getElementById('appModal');
      const dialog = document.getElementById('appModalDialog');
      const titleEl = document.getElementById('appModalTitle');
      const bodyEl = document.getElementById('appModalBody');
      const footerEl = document.getElementById('appModalFooter');
      if (!backdrop || !dialog) return;

      dialog.className = `modal-dialog ${size ? `modal-${size}` : ''}`;
      titleEl.textContent = title;
      bodyEl.innerHTML = bodyHtml;
      footerEl.innerHTML = footerHtml;
      footerEl.style.display = footerHtml ? 'flex' : 'none';
      backdrop.classList.add('open');

      if (typeof onReady === 'function') {
        onReady({ bodyEl, footerEl, close: () => this.closeModal() });
      }
    },

    closeModal() {
      const backdrop = document.getElementById('appModal');
      if (backdrop) backdrop.classList.remove('open');
    },

    confirmAction({ title = 'Confirm Action', message, confirmLabel = 'Confirm', confirmVariant = 'danger', onConfirm }) {
      const backdrop = document.getElementById('confirmModal');
      const titleEl = document.getElementById('confirmModalTitle');
      const msgEl = document.getElementById('confirmModalMessage');
      const okBtn = document.getElementById('confirmModalOk');
      const cancelBtn = document.getElementById('confirmModalCancel');
      const closeBtn = document.getElementById('confirmModalClose');
      if (!backdrop) return;

      titleEl.textContent = title;
      msgEl.textContent = message;
      okBtn.textContent = confirmLabel;
      okBtn.className = `btn btn-${confirmVariant}`;

      const cleanup = () => {
        backdrop.classList.remove('open');
        okBtn.onclick = null;
        cancelBtn.onclick = null;
        closeBtn.onclick = null;
      };

      okBtn.onclick = () => {
        cleanup();
        if (typeof onConfirm === 'function') onConfirm();
      };
      cancelBtn.onclick = cleanup;
      closeBtn.onclick = cleanup;
      backdrop.classList.add('open');
    },

    downloadCsv(fileName, headers, rows) {
      const esc = (cell) => {
        const str = String(cell ?? '');
        return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
      };
      const csvLines = [
        headers.map(esc).join(','),
        ...rows.map((r) => r.map(esc).join(','))
      ];
      const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    getUnderwriterNames() {
      const users = global.StorageService.getCollection('users');
      return users.map((u) => u.fullName);
    }
  };

  /* ========================================================================
     Settings & Profile Module
     ======================================================================== */
  const SettingsModule = {
    render(container) {
      const user = global.AuthService.getCurrentUser();
      const prefs = global.StorageService.getPrefs();
      const storageInfo = global.StorageService.getStorageUsageInfo();
      const weights = prefs.riskWeights;

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Account &amp; System Settings</h2>
              <p>Manage underwriter profile, appearance theme, risk model parameters &amp; local data storage</p>
            </div>
          </div>

          <div class="notice-banner notice-info">
            <span>${global.UIcons.icon('info', 18)}</span>
            <div>
              <strong>Frontend-Only Educational Prototype:</strong> All data, user accounts, risk weights, pricing rates, and document files are persisted in browser <code>localStorage</code>. Production systems require encrypted server databases, secure document storage, and actuarial validation.
            </div>
          </div>

          <div class="charts-grid-2">
            <!-- Profile Settings -->
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Underwriter Profile</h3>
                  <p class="card-subtitle">Displayed across underwriting decisions, timelines &amp; internal notes</p>
                </div>
              </div>
              <form id="settingsProfileForm" class="card-body">
                <div class="form-grid">
                  <div class="form-group">
                    <label class="form-label" for="setFullName">Full Name</label>
                    <input type="text" id="setFullName" class="form-control" value="${AppUtils.escapeHtml(user.fullName || '')}" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="setEmployeeId">Employee ID</label>
                    <input type="text" id="setEmployeeId" class="form-control" value="${AppUtils.escapeHtml(user.employeeId || '')}" readonly />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="setEmail">Email Address</label>
                    <input type="email" id="setEmail" class="form-control" value="${AppUtils.escapeHtml(user.email || '')}" readonly />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="setDepartment">Department</label>
                    <input type="text" id="setDepartment" class="form-control" value="${AppUtils.escapeHtml(user.department || '')}" required />
                  </div>
                  <div class="form-group full-width">
                    <label class="form-label" for="setRole">Role</label>
                    <select id="setRole" class="form-control">
                      ${['Underwriter', 'Senior Underwriter', 'Underwriting Manager', 'Risk Analyst'].map((r) => `
                        <option value="${r}" ${user.role === r ? 'selected' : ''}>${r}</option>
                      `).join('')}
                    </select>
                  </div>
                </div>
                <div class="mt-3 flex-between">
                  <span class="text-muted" style="font-size:0.78rem;">Last login: ${AppUtils.formatDateTime(user.lastLogin)}</span>
                  <button type="submit" class="btn btn-primary">Save Profile</button>
                </div>
              </form>
            </div>

            <!-- Appearance & Storage -->
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Appearance &amp; Data Persistence</h3>
                  <p class="card-subtitle">Theme preferences and browser localStorage management</p>
                </div>
              </div>
              <div class="card-body">
                <div class="kv-item mb-3 flex-between">
                  <div>
                    <div class="fw-600">Color Theme Mode</div>
                    <div class="text-muted" style="font-size:0.8rem;">Switch between Light Cyan SaaS and Dark Slate theme</div>
                  </div>
                  <button type="button" class="btn btn-outline" id="settingsThemeSwitch">
                    ${prefs.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                  </button>
                </div>

                <div class="kv-item mb-3">
                  <div class="flex-between mb-1">
                    <span class="fw-600" style="font-size:0.88rem;">Browser Storage Usage</span>
                    <span class="font-mono" style="font-size:0.82rem;">${storageInfo.usedKB} KB / ~${storageInfo.limitKB} KB (${storageInfo.percent}%)</span>
                  </div>
                  <div class="progress-bar-track">
                    <div class="progress-bar-fill" style="width:${storageInfo.percent}%;background:${storageInfo.percent > 80 ? 'var(--critical-red)' : 'var(--primary-cyan)'};"></div>
                  </div>
                </div>

                <div class="flex-gap mt-3">
                  <button type="button" class="btn btn-warning" id="resetSampleDataBtn">Reset Demo Sample Data</button>
                  <button type="button" class="btn btn-secondary" id="exportBackupJsonBtn">Export Full JSON Backup</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Illustrative Risk Weight Configuration -->
          <div class="card mt-3">
            <div class="card-header">
              <div>
                <h3 class="card-title">Illustrative Risk Scoring Weights</h3>
                <p class="card-subtitle">Weights automatically normalize to 100% during risk calculation (educational demo assumptions)</p>
              </div>
            </div>
            <form id="settingsWeightsForm" class="card-body">
              <div class="form-grid-3">
                ${[
                  ['age', 'Age Factor Weight'],
                  ['occupation', 'Occupation Factor Weight'],
                  ['lifestyle', 'Lifestyle Risk Weight'],
                  ['medical', 'Medical History Weight'],
                  ['incomeToCoverage', 'Income-to-Coverage Weight'],
                  ['obligations', 'Financial Obligations Weight'],
                  ['claimsHistory', 'Previous Claims Weight'],
                  ['productSpecific', 'Product / Property / Vehicle Weight']
                ].map(([key, label]) => `
                  <div class="form-group">
                    <label class="form-label" for="wt_${key}">${label}</label>
                    <input type="number" min="1" max="100" id="wt_${key}" class="form-control" value="${weights[key] || 10}" required />
                  </div>
                `).join('')}
              </div>
              <div class="mt-3 flex-between">
                <button type="button" class="btn btn-secondary" id="resetWeightsBtn">Restore Default Weights</button>
                <button type="submit" class="btn btn-primary">Save Risk Weights</button>
              </div>
            </form>
          </div>
        </div>
      `;

      document.getElementById('settingsProfileForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const fullName = document.getElementById('setFullName').value.trim();
        const department = document.getElementById('setDepartment').value.trim();
        const role = document.getElementById('setRole').value;
        if (fullName.length < 3) {
          AppUtils.showToast('Invalid Name', 'Full name must be at least 3 characters.', 'error');
          return;
        }
        global.StorageService.updateRecord('users', user.id, { fullName, department, role });
        const session = global.StorageService.getSession();
        if (session) {
          global.StorageService.setSession({ ...session, fullName, department, role }, session.rememberMe !== false);
        }
        AppRouter.syncUserHeader();
        AppUtils.showToast('Profile Updated', 'Your underwriter profile has been saved.', 'success');
      });

      document.getElementById('settingsThemeSwitch').addEventListener('click', () => {
        AppRouter.toggleTheme();
        this.render(container);
      });

      document.getElementById('resetSampleDataBtn').addEventListener('click', () => {
        AppUtils.confirmAction({
          title: 'Reset All Data to Sample Dataset?',
          message: 'This will restore the original 18 sample applications, guidelines, policies, documents, and notifications. Any unsaved changes will be replaced.',
          confirmLabel: 'Reset Demo Data',
          confirmVariant: 'warning',
          onConfirm: () => {
            global.StorageService.resetToSampleData();
            AppRouter.refreshGlobalCounters();
            global.NotificationService.renderBadgeAndPopover();
            AppUtils.showToast('Sample Data Restored', 'All modules now reflect the default demonstration dataset.', 'success');
            this.render(container);
          }
        });
      });

      document.getElementById('exportBackupJsonBtn').addEventListener('click', () => {
        const data = global.StorageService.getData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `UnderwritePro_Backup_${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        AppUtils.showToast('Backup Downloaded', 'Full application state exported as JSON.', 'success');
      });

      document.getElementById('settingsWeightsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const nextWeights = {};
        Object.keys(weights).forEach((k) => {
          nextWeights[k] = Math.max(1, Number(document.getElementById(`wt_${k}`).value) || 10);
        });
        global.StorageService.savePrefs({ riskWeights: nextWeights });
        AppUtils.showToast('Weights Saved', 'Updated weights will apply to future risk score calculations.', 'success');
      });

      document.getElementById('resetWeightsBtn').addEventListener('click', () => {
        global.StorageService.savePrefs({
          riskWeights: {
            age: 15, occupation: 10, lifestyle: 10, medical: 15,
            incomeToCoverage: 15, obligations: 10, claimsHistory: 15, productSpecific: 10
          }
        });
        AppUtils.showToast('Default Weights Restored', 'Risk factor weights reset to defaults.', 'info');
        this.render(container);
      });
    }
  };

  /* ========================================================================
     Main SPA Router & Shell Controller
     ======================================================================== */
  const AppRouter = {
    currentView: 'dashboard',
    contextParams: {},

    init() {
      global.StorageService.init();
      const user = global.AuthService.requireAuth();
      if (!user) return;

      this.applyTheme();
      this.injectStaticIcons();
      this.syncUserHeader();
      this.refreshGlobalCounters();
      global.NotificationService.renderBadgeAndPopover();
      this.bindShellEvents();

      const hashView = (global.location.hash || '').replace('#', '').trim();
      const initialView = VIEW_META[hashView] ? hashView : 'dashboard';
      this.navigate(initialView);
    },

    applyTheme() {
      const prefs = global.StorageService.getPrefs();
      const theme = prefs.theme || 'light';
      document.documentElement.setAttribute('data-theme', theme);
      const themeBtn = document.getElementById('themeToggleBtn');
      if (themeBtn && global.UIcons) {
        themeBtn.innerHTML = global.UIcons.icon(theme === 'dark' ? 'sun' : 'moon', 18);
        themeBtn.title = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      }
      const sidebar = document.getElementById('appSidebar');
      if (sidebar) {
        sidebar.classList.toggle('collapsed', Boolean(prefs.sidebarCollapsed));
      }
    },

    toggleTheme() {
      const prefs = global.StorageService.getPrefs();
      const next = prefs.theme === 'dark' ? 'light' : 'dark';
      global.StorageService.savePrefs({ theme: next });
      this.applyTheme();
      // Re-render dashboard/reports charts with updated theme colors
      if (this.currentView === 'dashboard' || this.currentView === 'reports') {
        this.renderCurrentView();
      }
    },

    injectStaticIcons() {
      if (!global.UIcons) return;
      document.querySelectorAll('[data-icon]').forEach((el) => {
        el.innerHTML = global.UIcons.icon(el.getAttribute('data-icon'), 18);
      });
      const map = {
        collapseSidebarBtn: ['chevronLeft', 16],
        expandSidebarBtn: ['chevronRight', 18],
        mobileMenuBtn: ['menu', 20],
        topbarSearchIcon: ['search', 16],
        notificationBellIcon: ['bell', 18]
      };
      Object.entries(map).forEach(([id, [name, sz]]) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = global.UIcons.icon(name, sz);
      });
    },

    syncUserHeader() {
      const user = global.AuthService.getCurrentUser();
      if (!user) return;
      const parts = String(user.fullName || 'UP').trim().split(/\s+/);
      const initials = ((parts[0] ? parts[0][0] : '') + (parts[1] ? parts[1][0] : '')).toUpperCase() || 'UP';

      const setTxt = (id, txt) => {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
      };
      setTxt('topbarUserAvatar', initials);
      setTxt('topbarUserName', user.fullName || 'Underwriter');
      setTxt('topbarUserRole', user.role || 'Underwriter');
      setTxt('popoverUserName', user.fullName || 'Underwriter');
      setTxt('popoverUserEmail', user.email || '');
      setTxt('popoverUserDept', user.department || 'Underwriting');
    },

    refreshGlobalCounters() {
      const apps = global.StorageService.getCollection('applications');
      const policies = global.StorageService.getCollection('policies');
      const appBadge = document.getElementById('navAppCountBadge');
      const polBadge = document.getElementById('navPolicyCountBadge');
      if (appBadge) appBadge.textContent = String(apps.length);
      if (polBadge) polBadge.textContent = String(policies.length);
    },

    bindShellEvents() {
      // Sidebar navigation
      document.querySelectorAll('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          const target = btn.getAttribute('data-nav');
          this.navigate(target);
          this.closeMobileSidebar();
        });
      });

      // Collapse/Expand sidebar
      const collapseBtn = document.getElementById('collapseSidebarBtn');
      const expandBtn = document.getElementById('expandSidebarBtn');
      const sidebar = document.getElementById('appSidebar');
      const toggleSidebar = () => {
        if (!sidebar) return;
        const collapsed = !sidebar.classList.contains('collapsed');
        sidebar.classList.toggle('collapsed', collapsed);
        global.StorageService.savePrefs({ sidebarCollapsed: collapsed });
        if (this.currentView === 'dashboard' || this.currentView === 'reports') {
          setTimeout(() => this.renderCurrentView(), 260);
        }
      };
      if (collapseBtn) collapseBtn.addEventListener('click', toggleSidebar);
      if (expandBtn) expandBtn.addEventListener('click', toggleSidebar);

      // Mobile drawer
      const mobileBtn = document.getElementById('mobileMenuBtn');
      const overlay = document.getElementById('sidebarOverlay');
      if (mobileBtn) {
        mobileBtn.addEventListener('click', () => {
          sidebar.classList.add('mobile-open');
          overlay.classList.add('open');
        });
      }
      if (overlay) {
        overlay.addEventListener('click', () => this.closeMobileSidebar());
      }

      // Theme toggle
      const themeBtn = document.getElementById('themeToggleBtn');
      if (themeBtn) themeBtn.addEventListener('click', () => this.toggleTheme());

      // Notifications popover
      const notifBtn = document.getElementById('notificationToggleBtn');
      const notifPop = document.getElementById('notificationPopover');
      const profileBtn = document.getElementById('profileMenuBtn');
      const profilePop = document.getElementById('profilePopover');

      if (notifBtn && notifPop) {
        notifBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (profilePop) profilePop.classList.remove('open');
          notifPop.classList.toggle('open');
          global.NotificationService.renderBadgeAndPopover();
        });
      }
      if (profileBtn && profilePop) {
        profileBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (notifPop) notifPop.classList.remove('open');
          profilePop.classList.toggle('open');
        });
      }

      document.getElementById('markAllReadBtn')?.addEventListener('click', () => {
        global.NotificationService.markAllRead();
      });
      document.getElementById('closeNotificationsBtn')?.addEventListener('click', () => {
        notifPop?.classList.remove('open');
      });
      document.getElementById('profileSettingsBtn')?.addEventListener('click', () => {
        profilePop?.classList.remove('open');
        this.navigate('settings');
      });

      document.addEventListener('click', (e) => {
        if (notifPop && !e.target.closest('.notification-wrap')) notifPop.classList.remove('open');
        if (profilePop && !e.target.closest('.profile-menu-wrap')) profilePop.classList.remove('open');
      });

      // Logout buttons
      const handleLogout = () => {
        AppUtils.confirmAction({
          title: 'Sign Out of UnderwritePro?',
          message: 'Your application records and changes remain safely saved in localStorage.',
          confirmLabel: 'Sign Out',
          confirmVariant: 'danger',
          onConfirm: () => global.AuthService.logout()
        });
      };
      document.getElementById('sidebarLogoutBtn')?.addEventListener('click', handleLogout);
      document.getElementById('topbarLogoutBtn')?.addEventListener('click', handleLogout);

      // Modal close wiring
      document.getElementById('appModalClose')?.addEventListener('click', () => AppUtils.closeModal());
      document.getElementById('appModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'appModal') AppUtils.closeModal();
      });

      // Global Quick Search
      const quickInput = document.getElementById('globalQuickSearch');
      if (quickInput) {
        quickInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const q = quickInput.value.trim();
            if (!q) return;
            this.navigate('applications', { search: q });
          }
        });
      }
    },

    closeMobileSidebar() {
      document.getElementById('appSidebar')?.classList.remove('mobile-open');
      document.getElementById('sidebarOverlay')?.classList.remove('open');
    },

    navigate(viewName, params = {}) {
      const target = VIEW_META[viewName] ? viewName : 'dashboard';
      this.currentView = target;
      this.contextParams = params || {};
      if (global.location.hash !== `#${target}`) {
        history.replaceState(null, '', `#${target}`);
      }

      document.querySelectorAll('.nav-item[data-nav]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === target);
      });

      const meta = VIEW_META[target];
      const titleEl = document.getElementById('topbarPageTitle');
      const subEl = document.getElementById('topbarPageSubtitle');
      if (titleEl) titleEl.textContent = meta.title;
      if (subEl) subEl.textContent = meta.subtitle;

      this.renderCurrentView();
    },

    renderCurrentView() {
      const container = document.getElementById('mainViewContainer');
      if (!container) return;
      global.ChartHelper.destroyAll();
      this.refreshGlobalCounters();

      switch (this.currentView) {
        case 'dashboard':
          global.DashboardModule.render(container);
          break;
        case 'applications':
          global.ApplicationsModule.render(container, this.contextParams);
          break;
        case 'risk-assessment':
          global.RiskAssessmentModule.render(container, this.contextParams);
          break;
        case 'guidelines':
          global.GuidelinesModule.render(container, this.contextParams);
          break;
        case 'decisions':
          global.DecisionsModule.render(container, this.contextParams);
          break;
        case 'pricing':
          global.PricingModule.render(container, this.contextParams);
          break;
        case 'policies':
          global.PoliciesModule.render(container, this.contextParams);
          break;
        case 'documents':
          global.DocumentsModule.render(container, this.contextParams);
          break;
        case 'reports':
          global.ReportsModule.render(container, this.contextParams);
          break;
        case 'settings':
          SettingsModule.render(container);
          break;
        default:
          global.DashboardModule.render(container);
      }
    }
  };

  global.AppUtils = AppUtils;
  global.AppRouter = AppRouter;

  document.addEventListener('DOMContentLoaded', () => {
    AppRouter.init();
  });
})(window);
