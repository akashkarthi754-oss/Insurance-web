/* ==========================================================================
   UnderwritePro - Application Management, Conditional Forms, Details, Timeline & Notes
   ========================================================================== */

(function (global) {
  'use strict';

  const APPLICATION_STATUSES = [
    'Submitted',
    'Under Review',
    'Pending',
    'Approved',
    'Declined',
    'More Info Required'
  ];

  const INSURANCE_TYPES = [
    'Life Insurance',
    'Health Insurance',
    'Vehicle Insurance',
    'Property Insurance',
    'Travel Insurance'
  ];

  const RISK_LEVELS = ['Low Risk', 'Medium Risk', 'High Risk', 'Critical Risk'];

  const ApplicationsModule = {
    filters: {
      search: '',
      status: '',
      riskLevel: '',
      insuranceType: '',
      dateFrom: '',
      dateTo: '',
      underwriter: ''
    },
    sortBy: 'applicationDate',
    sortDir: 'desc',
    currentPage: 1,
    pageSize: 8,

    render(container, params = {}) {
      if (params.search !== undefined) {
        this.filters.search = params.search;
        this.currentPage = 1;
      }

      const apps = global.StorageService.getCollection('applications');
      const underwriters = Array.from(new Set([
        ...global.AppUtils.getUnderwriterNames(),
        ...apps.map((a) => a.assignedUnderwriter).filter(Boolean)
      ]));

      // Filter
      let filtered = apps.filter((a) => {
        const q = this.filters.search.trim().toLowerCase();
        const matchSearch = !q ||
          a.id.toLowerCase().includes(q) ||
          a.fullName.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.insuranceType.toLowerCase().includes(q);
        const matchStatus = !this.filters.status || a.status === this.filters.status;
        const matchRisk = !this.filters.riskLevel || a.riskLevel === this.filters.riskLevel;
        const matchType = !this.filters.insuranceType || a.insuranceType === this.filters.insuranceType;
        const matchUw = !this.filters.underwriter || a.assignedUnderwriter === this.filters.underwriter;
        const matchFrom = !this.filters.dateFrom || a.applicationDate >= this.filters.dateFrom;
        const matchTo = !this.filters.dateTo || a.applicationDate <= this.filters.dateTo;
        return matchSearch && matchStatus && matchRisk && matchType && matchUw && matchFrom && matchTo;
      });

      // Sort
      filtered.sort((a, b) => {
        let va = a[this.sortBy];
        let vb = b[this.sortBy];
        if (this.sortBy === 'riskScore') {
          va = Number(va) || 0;
          vb = Number(vb) || 0;
        } else {
          va = String(va || '').toLowerCase();
          vb = String(vb || '').toLowerCase();
        }
        if (va < vb) return this.sortDir === 'asc' ? -1 : 1;
        if (va > vb) return this.sortDir === 'asc' ? 1 : -1;
        return 0;
      });

      const totalPages = Math.max(1, Math.ceil(filtered.length / this.pageSize));
      if (this.currentPage > totalPages) this.currentPage = totalPages;
      const startIdx = (this.currentPage - 1) * this.pageSize;
      const pageItems = filtered.slice(startIdx, startIdx + this.pageSize);

      const sortArrow = (field) => {
        if (this.sortBy !== field) return '<span class="sort-indicator">&#8597;</span>';
        return `<span class="sort-indicator">${this.sortDir === 'asc' ? '&#9650;' : '&#9660;'}</span>`;
      };

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Application Management</h2>
              <p>Create, evaluate, edit, sort &amp; track insurance applications across all underwriting stages</p>
            </div>
            <div class="section-actions">
              <button type="button" class="btn btn-outline" id="appsClearFiltersBtn">Reset Filters</button>
              <button type="button" class="btn btn-primary" id="addApplicationBtn">${global.UIcons.icon('plus', 16)} Add New Application</button>
            </div>
          </div>

          <!-- Search & Filter Bar -->
          <div class="filter-toolbar">
            <div class="filter-field filter-search">
              <label for="appSearchInput">Search (ID, Name, Email, Type)</label>
              <input type="search" id="appSearchInput" class="form-control" placeholder="Search APP-2026..., applicant or email..." value="${global.AppUtils.escapeHtml(this.filters.search)}" />
            </div>
            <div class="filter-field">
              <label for="appStatusFilter">Status</label>
              <select id="appStatusFilter" class="form-control">
                <option value="">All Statuses</option>
                ${APPLICATION_STATUSES.map((s) => `<option value="${s}" ${this.filters.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="appRiskFilter">Risk Level</label>
              <select id="appRiskFilter" class="form-control">
                <option value="">All Risk Levels</option>
                ${RISK_LEVELS.map((r) => `<option value="${r}" ${this.filters.riskLevel === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="appTypeFilter">Insurance Type</label>
              <select id="appTypeFilter" class="form-control">
                <option value="">All Types</option>
                ${INSURANCE_TYPES.map((t) => `<option value="${t}" ${this.filters.insuranceType === t ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="appUwFilter">Assigned Underwriter</label>
              <select id="appUwFilter" class="form-control">
                <option value="">All Underwriters</option>
                ${underwriters.map((u) => `<option value="${u}" ${this.filters.underwriter === u ? 'selected' : ''}>${global.AppUtils.escapeHtml(u)}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="appDateFrom">Date From</label>
              <input type="date" id="appDateFrom" class="form-control" value="${this.filters.dateFrom}" />
            </div>
            <div class="filter-field">
              <label for="appDateTo">Date To</label>
              <input type="date" id="appDateTo" class="form-control" value="${this.filters.dateTo}" />
            </div>
          </div>

          <!-- Applications Table -->
          <div class="card">
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th class="sortable" data-sort="id">Application ID ${sortArrow('id')}</th>
                    <th class="sortable" data-sort="fullName">Applicant Name ${sortArrow('fullName')}</th>
                    <th>Email</th>
                    <th>Phone Number</th>
                    <th class="sortable" data-sort="insuranceType">Insurance Type ${sortArrow('insuranceType')}</th>
                    <th class="sortable" data-sort="applicationDate">Application Date ${sortArrow('applicationDate')}</th>
                    <th class="sortable" data-sort="riskScore">Risk Score ${sortArrow('riskScore')}</th>
                    <th>Risk Level</th>
                    <th class="sortable" data-sort="status">Application Status ${sortArrow('status')}</th>
                    <th>Assigned Underwriter</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${pageItems.length ? pageItems.map((app) => `
                    <tr>
                      <td class="font-mono fw-600">${global.AppUtils.escapeHtml(app.id)}</td>
                      <td>
                        <div class="cell-primary">${global.AppUtils.escapeHtml(app.fullName)}</div>
                        <div class="cell-sub">${global.AppUtils.formatCurrency(app.coverageAmount)} coverage</div>
                      </td>
                      <td>${global.AppUtils.escapeHtml(app.email)}</td>
                      <td>${global.AppUtils.escapeHtml(app.phone)}</td>
                      <td>${global.AppUtils.escapeHtml(app.insuranceType)}</td>
                      <td>${global.AppUtils.formatDate(app.applicationDate)}</td>
                      <td class="fw-700">${app.riskScore ?? '—'}</td>
                      <td>${global.AppUtils.getRiskBadge(app.riskLevel)}</td>
                      <td>${global.AppUtils.getStatusBadge(app.status)}</td>
                      <td>${global.AppUtils.escapeHtml(app.assignedUnderwriter)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-sm btn-secondary" data-app-view="${app.id}" title="View Details, Timeline & Notes">View</button>
                          <button type="button" class="btn btn-sm btn-outline" data-app-edit="${app.id}" title="Edit Application">Edit</button>
                          ${app.status === 'More Info Required' ? `<button type="button" class="btn btn-sm btn-success" data-app-resubmit="${app.id}" title="Resubmit for Review">Resubmit</button>` : ''}
                          <button type="button" class="btn btn-sm btn-danger" data-app-delete="${app.id}" title="Delete Application">${global.UIcons.icon('trash', 14)}</button>
                        </div>
                      </td>
                    </tr>
                  `).join('') : `
                    <tr>
                      <td colspan="11">
                        <div class="empty-state">
                          <h4>No Matching Applications</h4>
                          <p>Try clearing search filters or add a new insurance application.</p>
                        </div>
                      </td>
                    </tr>
                  `}
                </tbody>
              </table>
            </div>

            <div class="table-footer">
              <span>Showing ${filtered.length ? startIdx + 1 : 0}–${Math.min(startIdx + this.pageSize, filtered.length)} of ${filtered.length} applications</span>
              <div class="pagination">
                <button type="button" class="page-btn" id="appPrevPage" ${this.currentPage <= 1 ? 'disabled' : ''}>Prev</button>
                ${Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => `
                  <button type="button" class="page-btn ${p === this.currentPage ? 'active' : ''}" data-app-page="${p}">${p}</button>
                `).join('')}
                <button type="button" class="page-btn" id="appNextPage" ${this.currentPage >= totalPages ? 'disabled' : ''}>Next</button>
              </div>
            </div>
          </div>
        </div>
      `;

      // Bind Filters & Sort
      const bindFilter = (elId, key, evt = 'change') => {
        document.getElementById(elId)?.addEventListener(evt, (e) => {
          this.filters[key] = e.target.value;
          this.currentPage = 1;
          this.render(container);
        });
      };
      bindFilter('appSearchInput', 'search', 'input');
      bindFilter('appStatusFilter', 'status');
      bindFilter('appRiskFilter', 'riskLevel');
      bindFilter('appTypeFilter', 'insuranceType');
      bindFilter('appUwFilter', 'underwriter');
      bindFilter('appDateFrom', 'dateFrom');
      bindFilter('appDateTo', 'dateTo');

      document.getElementById('appsClearFiltersBtn').addEventListener('click', () => {
        this.filters = { search: '', status: '', riskLevel: '', insuranceType: '', dateFrom: '', dateTo: '', underwriter: '' };
        this.currentPage = 1;
        this.render(container);
      });

      document.getElementById('addApplicationBtn').addEventListener('click', () => this.openFormModal(null, container));

      container.querySelectorAll('th.sortable').forEach((th) => {
        th.addEventListener('click', () => {
          const field = th.getAttribute('data-sort');
          if (this.sortBy === field) this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
          else { this.sortBy = field; this.sortDir = 'asc'; }
          this.render(container);
        });
      });

      container.querySelectorAll('[data-app-page]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.currentPage = Number(btn.getAttribute('data-app-page'));
          this.render(container);
        });
      });
      document.getElementById('appPrevPage')?.addEventListener('click', () => {
        if (this.currentPage > 1) { this.currentPage -= 1; this.render(container); }
      });
      document.getElementById('appNextPage')?.addEventListener('click', () => {
        if (this.currentPage < totalPages) { this.currentPage += 1; this.render(container); }
      });

      // Row actions
      container.querySelectorAll('[data-app-view]').forEach((btn) => {
        btn.addEventListener('click', () => this.openDetailsModal(btn.getAttribute('data-app-view'), container));
      });
      container.querySelectorAll('[data-app-edit]').forEach((btn) => {
        btn.addEventListener('click', () => this.openFormModal(btn.getAttribute('data-app-edit'), container));
      });
      container.querySelectorAll('[data-app-resubmit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-app-resubmit');
          global.StorageService.updateRecord('applications', id, {
            status: 'Under Review',
            updatedAt: new Date().toISOString()
          });
          global.TimelineService.addEvent(id, 'Application Updated', 'Applicant provided requested updates and resubmitted for Under Review.');
          global.NotificationService.push('pending_review', 'Application Resubmitted', `${id} has been resubmitted and returned to Under Review.`, id);
          global.AppUtils.showToast('Application Resubmitted', `${id} moved back to Under Review.`, 'success');
          this.render(container);
        });
      });
      container.querySelectorAll('[data-app-delete]').forEach((btn) => {
        btn.addEventListener('click', () => this.confirmDeleteApplication(btn.getAttribute('data-app-delete'), container));
      });

      // Open modal if requested via route params
      if (params.openCreate) {
        global.AppRouter.contextParams = {};
        this.openFormModal(null, container);
      } else if (params.openDetailsId) {
        const id = params.openDetailsId;
        global.AppRouter.contextParams = {};
        this.openDetailsModal(id, container);
      }
    },

    confirmDeleteApplication(appId, container) {
      const app = global.StorageService.getById('applications', appId);
      if (!app) return;
      const linkedPolicies = global.StorageService.getCollection('policies').filter((p) => p.applicationId === appId);
      const warnSuffix = linkedPolicies.length
        ? ` Warning: ${linkedPolicies.length} linked policy record(s) (${linkedPolicies.map((p) => p.policyNumber).join(', ')}) will also be removed to prevent broken references.`
        : '';

      global.AppUtils.confirmAction({
        title: `Delete Application ${appId}?`,
        message: `Are you sure you want to permanently delete ${app.fullName}'s application and all linked assessments, decisions, documents, notes, and timeline events?${warnSuffix}`,
        confirmLabel: 'Delete Permanently',
        onConfirm: () => {
          global.StorageService.deleteRecord('applications', appId);
          // Cascade clean all related collections so zero broken references remain
          ['riskAssessments', 'decisions', 'policies', 'documents', 'notes'].forEach((col) => {
            const cleaned = global.StorageService.getCollection(col).filter((r) => r.applicationId !== appId);
            global.StorageService.setCollection(col, cleaned);
          });
          global.TimelineService.deleteEventsForApplication(appId);
          global.NotificationService.removeForApplication(appId);
          global.AppRouter.refreshGlobalCounters();
          global.AppUtils.showToast('Application Deleted', `${appId} and all linked references were cleanly removed.`, 'info');
          this.render(container);
        }
      });
    },

    openFormModal(editId, container) {
      const existing = editId ? global.StorageService.getById('applications', editId) : null;
      const currentUser = global.AuthService.getCurrentUser();
      const underwriters = global.AppUtils.getUnderwriterNames();

      const app = existing || {
        fullName: '', dob: '', age: '', gender: 'Female', email: '', phone: '', address: '', occupation: '',
        insuranceType: 'Life Insurance', coverageAmount: 250000, policyDuration: 10, insurancePurpose: '', previousInsuranceDetails: '',
        annualIncome: 85000, employmentType: 'Full-Time Salaried', existingCoverage: 0, financialObligations: 15000,
        medicalHistory: '', lifestyleRisk: 'Low',
        vehicleMakeModel: '', vehicleYear: 2024, vehicleCondition: 'Good', drivingRecord: '',
        propertyLocation: '', propertyValue: '', propertyCondition: 'Good', environmentalExposure: 'Low',
        travelDestination: '', travelPurpose: '',
        previousClaimsHistory: 'None', riskInfo: '', notes: '',
        assignedUnderwriter: currentUser ? currentUser.fullName : (underwriters[0] || 'Sarah Jenkins'),
        status: 'Submitted'
      };

      global.AppUtils.openModal({
        title: existing ? `Edit Application – ${existing.id}` : 'New Insurance Application',
        size: 'xl',
        bodyHtml: `
          <form id="applicationForm" class="form-grid" novalidate>
            <div class="form-section-title">1. Personal Information</div>
            <div class="form-group">
              <label class="form-label" for="afFullName">Full Name <span class="required-star">*</span></label>
              <input type="text" id="afFullName" class="form-control" value="${global.AppUtils.escapeHtml(app.fullName)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afDob">Date of Birth <span class="required-star">*</span></label>
              <input type="date" id="afDob" class="form-control" value="${app.dob || ''}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afAge">Age <span class="required-star">*</span></label>
              <input type="number" id="afAge" class="form-control" min="1" max="110" value="${app.age || ''}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afGender">Gender</label>
              <select id="afGender" class="form-control">
                ${['Female', 'Male', 'Non-Binary', 'Prefer Not to Say'].map((g) => `<option value="${g}" ${app.gender === g ? 'selected' : ''}>${g}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="afEmail">Email Address <span class="required-star">*</span></label>
              <input type="email" id="afEmail" class="form-control" value="${global.AppUtils.escapeHtml(app.email)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afPhone">Phone Number <span class="required-star">*</span></label>
              <input type="tel" id="afPhone" class="form-control" value="${global.AppUtils.escapeHtml(app.phone)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afOccupation">Occupation <span class="required-star">*</span></label>
              <input type="text" id="afOccupation" class="form-control" value="${global.AppUtils.escapeHtml(app.occupation)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afAddress">Residential Address <span class="required-star">*</span></label>
              <input type="text" id="afAddress" class="form-control" value="${global.AppUtils.escapeHtml(app.address)}" required />
            </div>

            <div class="form-section-title">2. Insurance Information</div>
            <div class="form-group">
              <label class="form-label" for="afInsuranceType">Insurance Type <span class="required-star">*</span></label>
              <select id="afInsuranceType" class="form-control" required>
                ${INSURANCE_TYPES.map((t) => `<option value="${t}" ${app.insuranceType === t ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="afCoverage">Coverage Amount ($) <span class="required-star">*</span></label>
              <input type="number" id="afCoverage" class="form-control" min="5000" step="1000" value="${app.coverageAmount}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afDuration">Requested Policy Duration (Years) <span class="required-star">*</span></label>
              <input type="number" id="afDuration" class="form-control" min="1" max="40" value="${app.policyDuration}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afUnderwriter">Assigned Underwriter</label>
              <select id="afUnderwriter" class="form-control">
                ${underwriters.map((u) => `<option value="${global.AppUtils.escapeHtml(u)}" ${app.assignedUnderwriter === u ? 'selected' : ''}>${global.AppUtils.escapeHtml(u)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="afPurpose">Insurance Purpose <span class="required-star">*</span></label>
              <input type="text" id="afPurpose" class="form-control" value="${global.AppUtils.escapeHtml(app.insurancePurpose)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afPrevInsurance">Previous Insurance Details</label>
              <input type="text" id="afPrevInsurance" class="form-control" value="${global.AppUtils.escapeHtml(app.previousInsuranceDetails || '')}" />
            </div>

            <div class="form-section-title">3. Financial Information</div>
            <div class="form-group">
              <label class="form-label" for="afIncome">Annual Income ($) <span class="required-star">*</span></label>
              <input type="number" id="afIncome" class="form-control" min="1000" step="500" value="${app.annualIncome}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="afEmpType">Employment Type</label>
              <select id="afEmpType" class="form-control">
                ${['Full-Time Salaried', 'Self-Employed', 'Contract', 'Business Owner', 'Retired'].map((e) => `<option value="${e}" ${app.employmentType === e ? 'selected' : ''}>${e}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="afExistingCov">Existing Insurance Coverage ($)</label>
              <input type="number" id="afExistingCov" class="form-control" min="0" step="1000" value="${app.existingCoverage || 0}" />
            </div>
            <div class="form-group">
              <label class="form-label" for="afObligations">Financial Obligations ($/yr)</label>
              <input type="number" id="afObligations" class="form-control" min="0" step="500" value="${app.financialObligations || 0}" />
            </div>

            <div class="form-section-title">4. Product-Specific &amp; Additional Information</div>
            <!-- Conditional Product Block -->
            <div id="conditionalProductFields" class="conditional-block"></div>

            <div class="form-group">
              <label class="form-label" for="afClaims">Previous Claims History</label>
              <select id="afClaims" class="form-control">
                ${['None', '1 Claim', '2+ Claims'].map((c) => `<option value="${c}" ${app.previousClaimsHistory === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="afLifestyle">Lifestyle Risk</label>
              <select id="afLifestyle" class="form-control">
                ${['Low', 'Moderate', 'High'].map((l) => `<option value="${l}" ${app.lifestyleRisk === l ? 'selected' : ''}>${l}</option>`).join('')}
              </select>
            </div>
            <div class="form-group full-width">
              <label class="form-label" for="afRiskInfo">Risk-Related Information</label>
              <input type="text" id="afRiskInfo" class="form-control" value="${global.AppUtils.escapeHtml(app.riskInfo || '')}" placeholder="e.g., Non-smoker, alarm installed, high annual mileage..." />
            </div>
            <div class="form-group full-width">
              <label class="form-label" for="afNotes">Applicant-Facing Notes</label>
              <textarea id="afNotes" class="form-control" placeholder="General application notes...">${global.AppUtils.escapeHtml(app.notes || '')}</textarea>
            </div>
          </form>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" onclick="AppUtils.closeModal()">Cancel</button>
          <button type="submit" form="applicationForm" class="btn btn-primary">${existing ? 'Save Changes' : 'Submit Application'}</button>
        `,
        onReady: ({ close }) => {
          const dobEl = document.getElementById('afDob');
          const ageEl = document.getElementById('afAge');
          const typeEl = document.getElementById('afInsuranceType');
          const condContainer = document.getElementById('conditionalProductFields');

          dobEl.addEventListener('change', () => {
            const calcAge = global.AppUtils.calculateAge(dobEl.value);
            if (calcAge !== '') ageEl.value = calcAge;
          });

          const renderConditional = () => {
            const t = typeEl.value;
            if (t === 'Life Insurance' || t === 'Health Insurance') {
              condContainer.innerHTML = `
                <h4>Medical &amp; Health Disclosure (${t})</h4>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label" for="afMedical">Medical History</label>
                  <textarea id="afMedical" class="form-control" placeholder="Conditions, medications, surgeries or 'No chronic conditions'...">${global.AppUtils.escapeHtml(app.medicalHistory || '')}</textarea>
                </div>
              `;
            } else if (t === 'Vehicle Insurance') {
              condContainer.innerHTML = `
                <h4>Vehicle &amp; Driver Risk Details</h4>
                <div class="form-grid">
                  <div class="form-group">
                    <label class="form-label" for="afVehModel">Vehicle Make &amp; Model</label>
                    <input type="text" id="afVehModel" class="form-control" value="${global.AppUtils.escapeHtml(app.vehicleMakeModel || '')}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="afVehCond">Vehicle Condition</label>
                    <select id="afVehCond" class="form-control">
                      ${['Excellent', 'Good', 'Fair', 'Needs Repair'].map((c) => `<option value="${c}" ${app.vehicleCondition === c ? 'selected' : ''}>${c}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group full-width">
                    <label class="form-label" for="afDrivingRec">Driving Record &amp; Violations</label>
                    <input type="text" id="afDrivingRec" class="form-control" value="${global.AppUtils.escapeHtml(app.drivingRecord || '')}" />
                  </div>
                </div>
              `;
            } else if (t === 'Property Insurance') {
              condContainer.innerHTML = `
                <h4>Property Risk Details</h4>
                <div class="form-grid">
                  <div class="form-group">
                    <label class="form-label" for="afPropLoc">Property Location / Zone</label>
                    <input type="text" id="afPropLoc" class="form-control" value="${global.AppUtils.escapeHtml(app.propertyLocation || '')}" placeholder="e.g., Suburban Low-Hazard / Coastal Zone" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="afPropVal">Property Value ($)</label>
                    <input type="number" id="afPropVal" class="form-control" value="${app.propertyValue || app.coverageAmount}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="afPropCond">Property Condition</label>
                    <input type="text" id="afPropCond" class="form-control" value="${global.AppUtils.escapeHtml(app.propertyCondition || 'Good')}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="afEnvExp">Environmental Exposure</label>
                    <select id="afEnvExp" class="form-control">
                      ${['Low', 'Moderate Hail Exposure', 'Moderate Winter Freeze Exposure', 'High Coastal Wind & Flood Exposure', 'Extreme Wildfire Hazard'].map((e) => `<option value="${e}" ${app.environmentalExposure === e ? 'selected' : ''}>${e}</option>`).join('')}
                    </select>
                  </div>
                </div>
              `;
            } else {
              condContainer.innerHTML = `
                <h4>Travel &amp; Medical Disclosure</h4>
                <div class="form-grid">
                  <div class="form-group">
                    <label class="form-label" for="afTravelDest">Travel Destinations</label>
                    <input type="text" id="afTravelDest" class="form-control" value="${global.AppUtils.escapeHtml(app.travelDestination || '')}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="afTravelPurpose">Travel Purpose</label>
                    <input type="text" id="afTravelPurpose" class="form-control" value="${global.AppUtils.escapeHtml(app.travelPurpose || '')}" />
                  </div>
                  <div class="form-group full-width">
                    <label class="form-label" for="afMedical">Pre-existing Medical Notes</label>
                    <input type="text" id="afMedical" class="form-control" value="${global.AppUtils.escapeHtml(app.medicalHistory || '')}" />
                  </div>
                </div>
              `;
            }
          };

          renderConditional();
          typeEl.addEventListener('change', renderConditional);

          document.getElementById('applicationForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const fullName = document.getElementById('afFullName').value.trim();
            const dob = document.getElementById('afDob').value;
            const age = Number(document.getElementById('afAge').value);
            const email = document.getElementById('afEmail').value.trim();
            const phone = document.getElementById('afPhone').value.trim();
            const occupation = document.getElementById('afOccupation').value.trim();
            const address = document.getElementById('afAddress').value.trim();
            const coverageAmount = Number(document.getElementById('afCoverage').value);
            const policyDuration = Number(document.getElementById('afDuration').value);
            const insurancePurpose = document.getElementById('afPurpose').value.trim();
            const annualIncome = Number(document.getElementById('afIncome').value);

            if (!fullName || !dob || !age || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !phone || !occupation || !address || coverageAmount < 5000 || annualIncome <= 0 || !insurancePurpose) {
              global.AppUtils.showToast('Validation Error', 'Please complete all required personal, insurance, and financial fields accurately.', 'error');
              return;
            }

            const nowIso = new Date().toISOString();
            const today = nowIso.slice(0, 10);
            const payload = {
              fullName,
              dob,
              age,
              gender: document.getElementById('afGender').value,
              email,
              phone,
              address,
              occupation,
              insuranceType: typeEl.value,
              coverageAmount,
              policyDuration,
              insurancePurpose,
              previousInsuranceDetails: document.getElementById('afPrevInsurance').value.trim(),
              annualIncome,
              employmentType: document.getElementById('afEmpType').value,
              existingCoverage: Number(document.getElementById('afExistingCov').value) || 0,
              financialObligations: Number(document.getElementById('afObligations').value) || 0,
              previousClaimsHistory: document.getElementById('afClaims').value,
              lifestyleRisk: document.getElementById('afLifestyle').value,
              riskInfo: document.getElementById('afRiskInfo').value.trim(),
              notes: document.getElementById('afNotes').value.trim(),
              assignedUnderwriter: document.getElementById('afUnderwriter').value,
              medicalHistory: document.getElementById('afMedical')?.value.trim() || app.medicalHistory || '',
              vehicleMakeModel: document.getElementById('afVehModel')?.value.trim() || app.vehicleMakeModel || '',
              vehicleCondition: document.getElementById('afVehCond')?.value || app.vehicleCondition || '',
              drivingRecord: document.getElementById('afDrivingRec')?.value.trim() || app.drivingRecord || '',
              propertyLocation: document.getElementById('afPropLoc')?.value.trim() || app.propertyLocation || '',
              propertyValue: Number(document.getElementById('afPropVal')?.value) || app.propertyValue || coverageAmount,
              propertyCondition: document.getElementById('afPropCond')?.value.trim() || app.propertyCondition || '',
              environmentalExposure: document.getElementById('afEnvExp')?.value || app.environmentalExposure || '',
              travelDestination: document.getElementById('afTravelDest')?.value.trim() || app.travelDestination || '',
              travelPurpose: document.getElementById('afTravelPurpose')?.value.trim() || app.travelPurpose || '',
              updatedAt: nowIso
            };

            if (existing) {
              const merged = Object.assign({}, existing, payload);
              const calc = global.RiskAssessmentModule.evaluateFactors(merged);
              const pricing = global.PricingModule.calculateForApplication({ ...merged, riskScore: calc.overallScore, riskLevel: calc.riskLevel });
              global.StorageService.updateRecord('applications', existing.id, {
                ...payload,
                riskScore: calc.overallScore,
                riskLevel: calc.riskLevel,
                pricingEstimate: pricing
              });
              global.TimelineService.addEvent(existing.id, 'Application Updated', `Application fields updated; risk score recalculated (${calc.overallScore}/100).`);
              if (existing.assignedUnderwriter !== payload.assignedUnderwriter) {
                global.TimelineService.addEvent(existing.id, 'Application Assigned', `Reassigned to ${payload.assignedUnderwriter}.`);
              }
              global.AppUtils.showToast('Application Updated', `${existing.id} saved across all modules.`, 'success');
            } else {
              const year = new Date().getFullYear();
              const newId = global.StorageService.generateUniqueId(`APP-${year}-`, 'applications', 'id', 1001);
              const draftApp = Object.assign({
                id: newId,
                applicationDate: today,
                status: 'Submitted',
                decisionDate: null,
                seniorReviewRequired: false,
                createdAt: nowIso
              }, payload);

              const calc = global.RiskAssessmentModule.evaluateFactors(draftApp);
              draftApp.riskScore = calc.overallScore;
              draftApp.riskLevel = calc.riskLevel;
              draftApp.pricingEstimate = global.PricingModule.calculateForApplication(draftApp);

              global.StorageService.addRecord('applications', draftApp);
              // Save initial automatic risk assessment record
              global.StorageService.addRecord('riskAssessments', {
                id: global.StorageService.generateUniqueId('RA-', 'riskAssessments', 'id', 1001),
                applicationId: newId,
                assessedBy: 'Automated Intake Scoring',
                assessmentDate: today,
                insuranceType: draftApp.insuranceType,
                factors: calc.factors,
                overallScore: calc.overallScore,
                riskLevel: calc.riskLevel,
                summary: calc.summary,
                recommendations: calc.recommendations,
                isLatest: true
              });

              global.TimelineService.addEvent(newId, 'Application Created', `${draftApp.insuranceType} application created for ${draftApp.fullName}.`);
              global.TimelineService.addEvent(newId, 'Application Submitted', `Status set to Submitted. Assigned to ${draftApp.assignedUnderwriter}.`);
              global.NotificationService.push('new_application', 'New Application Submitted', `${newId} (${draftApp.fullName} – ${draftApp.insuranceType}) added.`, newId);
              if (calc.overallScore >= 51) {
                global.NotificationService.push('high_risk', `${calc.riskLevel} Application Alert`, `${newId} scored ${calc.overallScore}/100 at intake.`, newId);
              }
              global.AppUtils.showToast('Application Created', `${newId} submitted with initial Risk Score ${calc.overallScore}/100.`, 'success');
            }

            global.AppRouter.refreshGlobalCounters();
            close();
            if (container) this.render(container);
          });
        }
      });
    },

    openDetailsModal(appId, container = null, activeTab = 'overview') {
      const app = global.StorageService.getById('applications', appId);
      if (!app) return;

      const decisions = global.StorageService.getCollection('decisions').filter((d) => d.applicationId === appId);
      const docs = global.StorageService.getCollection('documents').filter((d) => d.applicationId === appId);
      const notes = global.StorageService.getCollection('notes').filter((n) => n.applicationId === appId);
      const policies = global.StorageService.getCollection('policies').filter((p) => p.applicationId === appId);
      const risk = global.RiskAssessmentModule.evaluateFactors(app);
      const compliance = global.GuidelinesModule.evaluateApplication(app);
      const pricing = app.pricingEstimate || global.PricingModule.calculateForApplication(app);

      const tabs = [
        ['overview', 'Overview'],
        ['risk', 'Risk & Guidelines'],
        ['pricing', `Pricing & Decisions (${decisions.length})`],
        ['docs', `Documents (${docs.length})`],
        ['timeline', 'Timeline'],
        ['notes', `Internal Notes (${notes.length})`]
      ];

      global.AppUtils.openModal({
        title: `Application File – ${app.id} (${app.fullName})`,
        size: 'xl',
        bodyHtml: `
          <div class="flex-between mb-3" style="flex-wrap:wrap;gap:10px;">
            <div class="flex-gap">
              ${global.AppUtils.getStatusBadge(app.status)}
              ${global.AppUtils.getRiskBadge(app.riskLevel, app.riskScore)}
              <span class="badge badge-cyan">${global.AppUtils.escapeHtml(app.insuranceType)}</span>
              ${policies.length ? `<span class="badge badge-active">Policy: ${policies[0].policyNumber}</span>` : ''}
            </div>
            <div class="flex-gap">
              <button type="button" class="btn btn-sm btn-outline" id="detGoRiskBtn">Assess Risk</button>
              <button type="button" class="btn btn-sm btn-outline" id="detGoPricingBtn">Price Policy</button>
              <button type="button" class="btn btn-sm btn-primary" id="detGoDecisionBtn">Record Decision</button>
              ${app.status === 'Approved' && !policies.length ? `<button type="button" class="btn btn-sm btn-success" id="detGenPolicyBtn">Generate Policy</button>` : ''}
            </div>
          </div>

          <div class="tabs-nav" id="appDetailTabs">
            ${tabs.map(([k, lbl]) => `
              <button type="button" class="tab-btn ${activeTab === k ? 'active' : ''}" data-det-tab="${k}">${lbl}</button>
            `).join('')}
          </div>

          <div id="detTabPanel"></div>
        `,
        footerHtml: `
          <button type="button" class="btn btn-outline" id="detPrintSummaryBtn">${global.UIcons.icon('printer', 15)} Print Summary</button>
          <button type="button" class="btn btn-secondary" onclick="AppUtils.closeModal()">Close</button>
        `,
        onReady: ({ close }) => {
          const panel = document.getElementById('detTabPanel');

          const renderTab = (tabKey) => {
            document.querySelectorAll('#appDetailTabs .tab-btn').forEach((b) => {
              b.classList.toggle('active', b.getAttribute('data-det-tab') === tabKey);
            });

            if (tabKey === 'overview') {
              panel.innerHTML = `
                <div class="kv-grid mb-3">
                  <div class="kv-item"><div class="kv-label">Full Name</div><div class="kv-value">${global.AppUtils.escapeHtml(app.fullName)}</div></div>
                  <div class="kv-item"><div class="kv-label">DOB / Age / Gender</div><div class="kv-value">${global.AppUtils.formatDate(app.dob)} (${app.age} yrs • ${app.gender})</div></div>
                  <div class="kv-item"><div class="kv-label">Email &amp; Phone</div><div class="kv-value">${global.AppUtils.escapeHtml(app.email)}<br/>${global.AppUtils.escapeHtml(app.phone)}</div></div>
                  <div class="kv-item"><div class="kv-label">Occupation</div><div class="kv-value">${global.AppUtils.escapeHtml(app.occupation)} (${global.AppUtils.escapeHtml(app.employmentType)})</div></div>
                  <div class="kv-item"><div class="kv-label">Coverage &amp; Term</div><div class="kv-value">${global.AppUtils.formatCurrency(app.coverageAmount)} / ${app.policyDuration} yrs</div></div>
                  <div class="kv-item"><div class="kv-label">Annual Income</div><div class="kv-value">${global.AppUtils.formatCurrency(app.annualIncome)}</div></div>
                  <div class="kv-item"><div class="kv-label">Obligations / Existing Cover</div><div class="kv-value">${global.AppUtils.formatCurrency(app.financialObligations)} / ${global.AppUtils.formatCurrency(app.existingCoverage)}</div></div>
                  <div class="kv-item"><div class="kv-label">Assigned Underwriter</div><div class="kv-value">${global.AppUtils.escapeHtml(app.assignedUnderwriter)}</div></div>
                </div>
                <div class="kv-item mb-2"><div class="kv-label">Residential Address</div><div class="kv-value">${global.AppUtils.escapeHtml(app.address)}</div></div>
                <div class="kv-item mb-2"><div class="kv-label">Purpose &amp; Prior Insurance</div><div class="kv-value" style="font-weight:500;">${global.AppUtils.escapeHtml(app.insurancePurpose)} — ${global.AppUtils.escapeHtml(app.previousInsuranceDetails || 'None')}</div></div>
                <div class="kv-item mb-2"><div class="kv-label">Product Risk Factors &amp; Claims</div><div class="kv-value" style="font-weight:500;">Claims: ${global.AppUtils.escapeHtml(app.previousClaimsHistory)} • ${global.AppUtils.escapeHtml(app.medicalHistory || app.drivingRecord || app.propertyLocation || app.travelDestination || app.riskInfo || 'Standard')}</div></div>
                <div class="kv-item"><div class="kv-label">Applicant-Facing Notes (Non-Internal)</div><div class="kv-value" style="font-weight:500;">${global.AppUtils.escapeHtml(app.notes || 'None')}</div></div>
              `;
            } else if (tabKey === 'risk') {
              panel.innerHTML = `
                <div class="mb-3">
                  <h4 class="mb-2">Risk Factor Breakdown (Score: ${app.riskScore}/100 – ${app.riskLevel})</h4>
                  <div class="table-wrapper">
                    <table class="data-table">
                      <thead><tr><th>Category</th><th>Factor</th><th>Value</th><th>Score</th><th>Weight</th><th>Contribution</th></tr></thead>
                      <tbody>
                        ${risk.factors.map((f) => `
                          <tr>
                            <td>${f.category}</td>
                            <td class="cell-primary">${f.label}</td>
                            <td>${global.AppUtils.escapeHtml(f.rawValue)}</td>
                            <td class="fw-700">${f.factorScore}</td>
                            <td>${f.weight}%</td>
                            <td>${f.weightedContribution}</td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div>
                  <h4 class="mb-2">Automated Underwriting Guideline Compliance</h4>
                  ${global.GuidelinesModule.renderEvaluationHtml(compliance)}
                </div>
              `;
            } else if (tabKey === 'pricing') {
              panel.innerHTML = `
                <div class="kv-grid mb-3">
                  <div class="kv-item"><div class="kv-label">Base Premium</div><div class="kv-value">${global.AppUtils.formatCurrency(pricing.basePremium)}</div></div>
                  <div class="kv-item"><div class="kv-label">Risk Adjustment</div><div class="kv-value">+ ${global.AppUtils.formatCurrency(pricing.riskAdjustment)}</div></div>
                  <div class="kv-item"><div class="kv-label">Discounts</div><div class="kv-value">- ${global.AppUtils.formatCurrency(pricing.discounts)}</div></div>
                  <div class="kv-item"><div class="kv-label">Final Annual / Monthly</div><div class="kv-value text-cyan">${global.AppUtils.formatCurrency(pricing.annualPremium)}/yr (${global.AppUtils.formatCurrency(pricing.monthlyPremium)}/mo)</div></div>
                </div>
                <h4 class="mb-2">Underwriting Decision History</h4>
                ${decisions.length ? `
                  <div class="table-wrapper">
                    <table class="data-table">
                      <thead><tr><th>Date</th><th>Decision</th><th>Underwriter</th><th>Reason &amp; Conditions</th></tr></thead>
                      <tbody>
                        ${decisions.map((d) => `
                          <tr>
                            <td>${global.AppUtils.formatDate(d.decisionDate)}</td>
                            <td><span class="badge badge-cyan">${global.AppUtils.escapeHtml(d.decisionType)}</span></td>
                            <td>${global.AppUtils.escapeHtml(d.underwriterName)}</td>
                            <td>
                              <div class="cell-primary">${global.AppUtils.escapeHtml(d.reason)}</div>
                              ${d.counterOfferCoverage ? `<div class="cell-sub">Counter Offer: ${global.AppUtils.formatCurrency(d.counterOfferCoverage)} cov @ ${global.AppUtils.formatCurrency(d.counterOfferAmount)}/yr (${d.counterOfferStatus})</div>` : ''}
                              ${d.comments ? `<div class="cell-sub">${global.AppUtils.escapeHtml(d.comments)}</div>` : ''}
                            </td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                ` : '<p class="text-muted">No underwriting decisions recorded for this application yet.</p>'}
              `;
            } else if (tabKey === 'docs') {
              panel.innerHTML = `
                <div class="flex-between mb-2">
                  <h4>Supporting Documents</h4>
                  <button type="button" class="btn btn-sm btn-primary" id="detUploadDocBtn">Upload Document</button>
                </div>
                ${docs.length ? `
                  <div class="table-wrapper">
                    <table class="data-table">
                      <thead><tr><th>File Name</th><th>Category</th><th>Size</th><th>Date</th><th>Status</th><th>Action</th></tr></thead>
                      <tbody>
                        ${docs.map((d) => `
                          <tr>
                            <td class="cell-primary">${global.AppUtils.escapeHtml(d.fileName)}</td>
                            <td>${global.AppUtils.escapeHtml(d.category)}</td>
                            <td>${global.AppUtils.formatFileSize(d.fileSize)}</td>
                            <td>${global.AppUtils.formatDate(d.uploadDate)}</td>
                            <td>${global.AppUtils.getStatusBadge(d.status)}</td>
                            <td><button type="button" class="btn btn-sm btn-secondary" data-det-dl-doc="${d.id}">Download</button></td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                ` : '<p class="text-muted">No documents linked to this application yet.</p>'}
              `;
              document.getElementById('detUploadDocBtn')?.addEventListener('click', () => {
                close();
                global.AppRouter.navigate('documents', { applicationId: appId });
              });
              panel.querySelectorAll('[data-det-dl-doc]').forEach((b) => {
                b.addEventListener('click', () => global.DocumentsModule.downloadDocument(b.getAttribute('data-det-dl-doc')));
              });
            } else if (tabKey === 'timeline') {
              panel.innerHTML = global.TimelineService.renderTimelineHtml(appId);
            } else if (tabKey === 'notes') {
              const currentNotes = global.StorageService.getCollection('notes').filter((n) => n.applicationId === appId);
              panel.innerHTML = `
                <div class="notes-split">
                  <div class="applicant-info-panel">
                    <span class="badge badge-cyan mb-2">Applicant-Facing Information</span>
                    <p style="font-size:0.86rem;color:var(--text-body);">${global.AppUtils.escapeHtml(app.notes || 'No applicant-facing notes recorded.')}</p>
                    <hr style="border:none;border-top:1px solid var(--border-color);margin:12px 0;" />
                    <form id="addInternalNoteForm">
                      <div class="form-group">
                        <label class="form-label" for="newInternalNoteText">Add Internal Underwriter Note</label>
                        <textarea id="newInternalNoteText" class="form-control" placeholder="Internal underwriting observations (not visible to applicant)..." required></textarea>
                      </div>
                      <button type="submit" class="btn btn-primary btn-sm">Add Internal Note</button>
                    </form>
                  </div>
                  <div class="internal-notes-panel">
                    <div class="flex-between mb-2">
                      <span class="badge badge-pending">Internal Underwriter Notes Only</span>
                      <span class="text-muted" style="font-size:0.76rem;">${currentNotes.length} note(s)</span>
                    </div>
                    ${currentNotes.length ? currentNotes.map((n) => `
                      <div class="note-card">
                        <div class="note-card-header">
                          <span class="note-author">${global.AppUtils.escapeHtml(n.authorName)} (${global.AppUtils.escapeHtml(n.authorRole || 'Underwriter')})</span>
                          <span class="note-time">${global.AppUtils.formatDateTime(n.updatedAt || n.createdAt)}</span>
                        </div>
                        <div class="note-body">${global.AppUtils.escapeHtml(n.content)}</div>
                        <div class="flex-gap mt-2">
                          <button type="button" class="btn btn-sm btn-ghost" data-edit-note="${n.id}">Edit</button>
                          <button type="button" class="btn btn-sm btn-ghost text-danger" data-delete-note="${n.id}">Delete</button>
                        </div>
                      </div>
                    `).join('') : '<p class="text-muted" style="font-size:0.85rem;">No internal notes yet.</p>'}
                  </div>
                </div>
              `;

              document.getElementById('addInternalNoteForm').addEventListener('submit', (e) => {
                e.preventDefault();
                const content = document.getElementById('newInternalNoteText').value.trim();
                if (!content) return;
                const user = global.AuthService.getCurrentUser();
                const now = new Date().toISOString();
                global.StorageService.addRecord('notes', {
                  id: global.StorageService.generateUniqueId('NOTE-', 'notes', 'id', 1001),
                  applicationId: appId,
                  authorName: user ? user.fullName : 'Underwriter',
                  authorRole: user ? user.role : 'Underwriter',
                  content,
                  isInternal: true,
                  createdAt: now,
                  updatedAt: now
                });
                global.AppUtils.showToast('Internal Note Added', 'Note saved to application history.', 'success');
                this.openDetailsModal(appId, container, 'notes');
              });

              panel.querySelectorAll('[data-edit-note]').forEach((btn) => {
                btn.addEventListener('click', () => {
                  const nId = btn.getAttribute('data-edit-note');
                  const note = global.StorageService.getById('notes', nId);
                  if (!note) return;
                  const updated = global.prompt('Edit internal underwriter note:', note.content);
                  if (updated !== null && updated.trim()) {
                    global.StorageService.updateRecord('notes', nId, {
                      content: updated.trim(),
                      updatedAt: new Date().toISOString()
                    });
                    global.AppUtils.showToast('Note Updated', 'Internal note updated.', 'success');
                    this.openDetailsModal(appId, container, 'notes');
                  }
                });
              });

              panel.querySelectorAll('[data-delete-note]').forEach((btn) => {
                btn.addEventListener('click', () => {
                  const nId = btn.getAttribute('data-delete-note');
                  global.StorageService.deleteRecord('notes', nId);
                  global.AppUtils.showToast('Note Deleted', 'Internal note removed.', 'info');
                  this.openDetailsModal(appId, container, 'notes');
                });
              });
            }
          };

          renderTab(activeTab);

          document.querySelectorAll('#appDetailTabs .tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => renderTab(btn.getAttribute('data-det-tab')));
          });

          document.getElementById('detGoRiskBtn').addEventListener('click', () => {
            close();
            global.AppRouter.navigate('risk-assessment', { applicationId: appId });
          });
          document.getElementById('detGoPricingBtn').addEventListener('click', () => {
            close();
            global.AppRouter.navigate('pricing', { applicationId: appId });
          });
          document.getElementById('detGoDecisionBtn').addEventListener('click', () => {
            close();
            global.AppRouter.navigate('decisions', { applicationId: appId });
          });
          document.getElementById('detGenPolicyBtn')?.addEventListener('click', () => {
            close();
            global.AppRouter.navigate('policies', { generateForAppId: appId });
          });
          document.getElementById('detPrintSummaryBtn').addEventListener('click', () => {
            global.PdfExporter.downloadDocument({
              fileName: `Application_Summary_${app.id}.pdf`,
              title: `UnderwritePro – Application Summary (${app.id})`,
              subtitle: `Applicant: ${app.fullName} | Type: ${app.insuranceType} | Status: ${app.status}`,
              sections: [
                {
                  heading: 'Applicant & Coverage Overview',
                  lines: [
                    `Applicant Name: ${app.fullName} (Age ${app.age}, ${app.gender})`,
                    `Email / Phone: ${app.email} | ${app.phone}`,
                    `Occupation: ${app.occupation} (${app.employmentType})`,
                    `Insurance Type: ${app.insuranceType}`,
                    `Coverage Requested: ${global.AppUtils.formatCurrency(app.coverageAmount)} for ${app.policyDuration} year(s)`,
                    `Annual Income: ${global.AppUtils.formatCurrency(app.annualIncome)} | Obligations: ${global.AppUtils.formatCurrency(app.financialObligations)}`,
                    `Assigned Underwriter: ${app.assignedUnderwriter}`
                  ]
                },
                {
                  heading: 'Risk Assessment & Pricing (Illustrative Demo)',
                  lines: [
                    `Risk Score: ${app.riskScore}/100 (${app.riskLevel})`,
                    `Guideline Compliance: ${compliance.overallStatus}`,
                    `Estimated Annual Premium: ${global.AppUtils.formatCurrency(pricing.annualPremium)} (${global.AppUtils.formatCurrency(pricing.monthlyPremium)}/mo)`
                  ]
                },
                {
                  heading: 'Timeline Highlights',
                  lines: global.TimelineService.getEventsForApplication(appId).map((ev) => `${global.AppUtils.formatDate(ev.timestamp)} - ${ev.eventName}: ${ev.description}`)
                }
              ]
            });
          });
        }
      });
    }
  };

  global.ApplicationsModule = ApplicationsModule;
})(window);
