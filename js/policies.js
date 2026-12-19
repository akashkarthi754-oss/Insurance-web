/* ==========================================================================
   UnderwritePro - Policy Issuance & Certificate Management Module
   Only Approved applications are eligible; duplicate policy generation prevented
   ========================================================================== */

(function (global) {
  'use strict';

  const POLICY_STATUSES = ['Active', 'Pending Issuance', 'Expired', 'Cancelled'];

  const PoliciesModule = {
    filters: { search: '', status: '', insuranceType: '' },

    render(container, params = {}) {
      const apps = global.StorageService.getCollection('applications');
      const policies = global.StorageService.getCollection('policies');

      const approvedApps = apps.filter((a) => a.status === 'Approved');
      const policiesByApp = new Map();
      policies.forEach((p) => {
        if (!policiesByApp.has(p.applicationId)) policiesByApp.set(p.applicationId, []);
        policiesByApp.get(p.applicationId).push(p);
      });

      const filteredPolicies = policies.filter((p) => {
        const q = this.filters.search.toLowerCase();
        const matchSearch = !q ||
          p.policyNumber.toLowerCase().includes(q) ||
          p.applicationId.toLowerCase().includes(q) ||
          p.policyholderName.toLowerCase().includes(q);
        const matchStatus = !this.filters.status || p.status === this.filters.status;
        const matchType = !this.filters.insuranceType || p.insuranceType === this.filters.insuranceType;
        return matchSearch && matchStatus && matchType;
      });

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Policy Issuance &amp; Registry</h2>
              <p>Generate unique policy certificates for approved applications, export PDFs &amp; track policy lifecycle</p>
            </div>
          </div>

          <!-- Eligible Approved Applications Panel -->
          <div class="card mb-3">
            <div class="card-header">
              <div>
                <h3 class="card-title">Approved Applications Eligible for Policy Issuance</h3>
                <p class="card-subtitle">Only applications with status <strong>Approved</strong> appear here. Duplicate generation is blocked unless an explicit renewal/replacement is authorized.</p>
              </div>
              <span class="badge badge-approved">${approvedApps.length} Approved</span>
            </div>
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Application ID</th>
                    <th>Applicant Name</th>
                    <th>Insurance Type</th>
                    <th>Coverage</th>
                    <th>Annual Premium</th>
                    <th>Issuance Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${approvedApps.length ? approvedApps.map((app) => {
                    const existingList = policiesByApp.get(app.id) || [];
                    const activeOrPending = existingList.find((p) => p.status === 'Active' || p.status === 'Pending Issuance');
                    const pricing = app.pricingEstimate || global.PricingModule.calculateForApplication(app);
                    return `
                      <tr>
                        <td class="font-mono fw-600">${app.id}</td>
                        <td class="cell-primary">${global.AppUtils.escapeHtml(app.fullName)}</td>
                        <td>${global.AppUtils.escapeHtml(app.insuranceType)}</td>
                        <td>${global.AppUtils.formatCurrency(app.coverageAmount)}</td>
                        <td class="fw-700 text-cyan">${global.AppUtils.formatCurrency(pricing.annualPremium)}/yr</td>
                        <td>
                          ${existingList.length
                            ? `<span class="badge badge-cyan">${existingList.length} Policy Issued (${existingList[0].policyNumber})</span>`
                            : `<span class="badge badge-pending">Ready to Issue</span>`}
                        </td>
                        <td>
                          ${!existingList.length ? `
                            <button type="button" class="btn btn-sm btn-success" data-gen-policy="${app.id}">Generate Policy</button>
                          ` : `
                            <button type="button" class="btn btn-sm btn-outline" data-renew-policy="${app.id}" title="${activeOrPending ? 'Requires explicit replacement/renewal authorization' : 'Issue renewal policy'}">Renewal / Replace</button>
                          `}
                        </td>
                      </tr>
                    `;
                  }).join('') : `<tr><td colspan="7" style="text-align:center;padding:24px;">No approved applications currently available. Approve an application in Decision Management first.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>

          <!-- Search & Filter Issued Policies -->
          <div class="filter-toolbar">
            <div class="filter-field filter-search">
              <label for="polSearch">Search Policies</label>
              <input type="search" id="polSearch" class="form-control" placeholder="Search policy number, application ID or policyholder..." value="${global.AppUtils.escapeHtml(this.filters.search)}" />
            </div>
            <div class="filter-field">
              <label for="polStatusFilter">Policy Status</label>
              <select id="polStatusFilter" class="form-control">
                <option value="">All Statuses</option>
                ${POLICY_STATUSES.map((s) => `<option value="${s}" ${this.filters.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="polTypeFilter">Insurance Type</label>
              <select id="polTypeFilter" class="form-control">
                <option value="">All Types</option>
                ${['Life Insurance', 'Health Insurance', 'Vehicle Insurance', 'Property Insurance', 'Travel Insurance'].map((t) => `
                  <option value="${t}" ${this.filters.insuranceType === t ? 'selected' : ''}>${t}</option>
                `).join('')}
              </select>
            </div>
          </div>

          <!-- Issued Policies Table -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Issued Insurance Policies</h3>
                <p class="card-subtitle">${filteredPolicies.length} policy record(s)</p>
              </div>
            </div>
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Policy Number</th>
                    <th>Application ID</th>
                    <th>Policyholder</th>
                    <th>Insurance Type</th>
                    <th>Coverage</th>
                    <th>Annual Premium</th>
                    <th>Effective Period</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filteredPolicies.length ? filteredPolicies.map((p) => `
                    <tr>
                      <td class="font-mono fw-700 text-cyan">${global.AppUtils.escapeHtml(p.policyNumber)}</td>
                      <td class="font-mono">${global.AppUtils.escapeHtml(p.applicationId)}</td>
                      <td class="cell-primary">${global.AppUtils.escapeHtml(p.policyholderName)}</td>
                      <td>${global.AppUtils.escapeHtml(p.insuranceType)}</td>
                      <td>${global.AppUtils.formatCurrency(p.coverageAmount)}</td>
                      <td class="fw-600">${global.AppUtils.formatCurrency(p.premiumAmount)}/yr</td>
                      <td>
                        <div>${global.AppUtils.formatDate(p.startDate)} &rarr; ${global.AppUtils.formatDate(p.endDate)}</div>
                        <div class="cell-sub">${p.durationYears} yr(s) • Issued ${global.AppUtils.formatDate(p.issuanceDate)}</div>
                      </td>
                      <td>${global.AppUtils.getStatusBadge(p.status)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-sm btn-secondary" data-pol-view="${p.id}">View</button>
                          <button type="button" class="btn btn-sm btn-outline" data-pol-pdf="${p.id}">PDF</button>
                          ${p.status === 'Pending Issuance' ? `<button type="button" class="btn btn-sm btn-success" data-pol-activate="${p.id}">Activate</button>` : ''}
                          ${p.status === 'Active' ? `<button type="button" class="btn btn-sm btn-danger" data-pol-cancel="${p.id}">Cancel</button>` : ''}
                        </div>
                      </td>
                    </tr>
                  `).join('') : `<tr><td colspan="9" style="text-align:center;padding:28px;">No policies match your filters.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      document.getElementById('polSearch').addEventListener('input', (e) => {
        this.filters.search = e.target.value;
        this.render(container);
      });
      document.getElementById('polStatusFilter').addEventListener('change', (e) => {
        this.filters.status = e.target.value;
        this.render(container);
      });
      document.getElementById('polTypeFilter').addEventListener('change', (e) => {
        this.filters.insuranceType = e.target.value;
        this.render(container);
      });

      container.querySelectorAll('[data-gen-policy]').forEach((btn) => {
        btn.addEventListener('click', () => this.openGeneratePolicyModal(btn.getAttribute('data-gen-policy'), false, container));
      });
      container.querySelectorAll('[data-renew-policy]').forEach((btn) => {
        btn.addEventListener('click', () => this.openGeneratePolicyModal(btn.getAttribute('data-renew-policy'), true, container));
      });
      container.querySelectorAll('[data-pol-view]').forEach((btn) => {
        btn.addEventListener('click', () => this.openPolicyDetailsModal(btn.getAttribute('data-pol-view')));
      });
      container.querySelectorAll('[data-pol-pdf]').forEach((btn) => {
        btn.addEventListener('click', () => this.downloadPolicyPdf(btn.getAttribute('data-pol-pdf')));
      });
      container.querySelectorAll('[data-pol-activate]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = global.StorageService.getById('policies', btn.getAttribute('data-pol-activate'));
          if (!p) return;
          const user = global.AuthService.getCurrentUser();
          const history = [...(p.history || []), { date: new Date().toISOString().slice(0, 10), action: 'Policy Activated', by: user?.fullName || 'Underwriter', note: 'Changed from Pending Issuance to Active.' }];
          global.StorageService.updateRecord('policies', p.id, { status: 'Active', history });
          global.AppUtils.showToast('Policy Activated', `${p.policyNumber} is now Active.`, 'success');
          this.render(container);
        });
      });
      container.querySelectorAll('[data-pol-cancel]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = global.StorageService.getById('policies', btn.getAttribute('data-pol-cancel'));
          if (!p) return;
          global.AppUtils.confirmAction({
            title: `Cancel Policy ${p.policyNumber}?`,
            message: `Confirm cancelling active policy for ${p.policyholderName}. This action will be recorded in policy history.`,
            confirmLabel: 'Cancel Policy',
            onConfirm: () => {
              const user = global.AuthService.getCurrentUser();
              const history = [...(p.history || []), { date: new Date().toISOString().slice(0, 10), action: 'Policy Cancelled', by: user?.fullName || 'Underwriter', note: 'Policy cancelled by underwriter.' }];
              global.StorageService.updateRecord('policies', p.id, { status: 'Cancelled', history });
              global.TimelineService.addEvent(p.applicationId, 'Application Updated', `Policy ${p.policyNumber} marked Cancelled.`);
              global.AppUtils.showToast('Policy Cancelled', `${p.policyNumber} status set to Cancelled.`, 'info');
              this.render(container);
            }
          });
        });
      });

      if (params.generateForAppId) {
        const targetId = params.generateForAppId;
        global.AppRouter.contextParams = {};
        const hasPolicy = policies.some((p) => p.applicationId === targetId);
        this.openGeneratePolicyModal(targetId, hasPolicy, container);
      }
    },

    openGeneratePolicyModal(appId, isRenewalMode, container) {
      const app = global.StorageService.getById('applications', appId);
      if (!app || app.status !== 'Approved') {
        global.AppUtils.showToast('Ineligible Application', 'Only Approved applications can generate an insurance policy.', 'error');
        return;
      }

      const existing = global.StorageService.getCollection('policies').filter((p) => p.applicationId === appId);
      if (existing.length && !isRenewalMode) {
        global.AppUtils.showToast('Duplicate Policy Prevented', `A policy (${existing[0].policyNumber}) already exists for ${appId}.`, 'warning');
        return;
      }

      const pricing = app.pricingEstimate || global.PricingModule.calculateForApplication(app);
      const user = global.AuthService.getCurrentUser();
      const today = new Date().toISOString().slice(0, 10);
      const endObj = new Date();
      endObj.setFullYear(endObj.getFullYear() + (Number(app.policyDuration) || 1));
      const defaultEnd = endObj.toISOString().slice(0, 10);
      const generatedNumber = global.StorageService.generateUniquePolicyNumber();

      global.AppUtils.openModal({
        title: isRenewalMode ? `Authorize Renewal / Replacement Policy (${app.id})` : `Generate Insurance Policy (${app.id})`,
        size: 'lg',
        bodyHtml: `
          <form id="generatePolicyForm" class="form-grid" novalidate>
            ${isRenewalMode ? `
              <div class="notice-banner notice-warning full-width" style="grid-column:1/-1;margin-bottom:4px;">
                <span><strong>Duplicate Prevention Override:</strong> Existing policy (${existing[0]?.policyNumber}) found. Enter explicit authorization reason to issue a renewal or replacement policy.</span>
              </div>
            ` : ''}
            <div class="form-group">
              <label class="form-label" for="gpNumber">Unique Policy Number</label>
              <input type="text" id="gpNumber" class="form-control font-mono" value="${generatedNumber}" readonly />
            </div>
            <div class="form-group">
              <label class="form-label" for="gpStatus">Initial Policy Status</label>
              <select id="gpStatus" class="form-control">
                <option value="Active">Active</option>
                <option value="Pending Issuance">Pending Issuance</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="gpHolder">Policyholder Name</label>
              <input type="text" id="gpHolder" class="form-control" value="${global.AppUtils.escapeHtml(app.fullName)}" readonly />
            </div>
            <div class="form-group">
              <label class="form-label" for="gpType">Insurance Type</label>
              <input type="text" id="gpType" class="form-control" value="${global.AppUtils.escapeHtml(app.insuranceType)}" readonly />
            </div>
            <div class="form-group">
              <label class="form-label" for="gpCoverage">Coverage Amount ($)</label>
              <input type="number" id="gpCoverage" class="form-control" value="${app.coverageAmount}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="gpPremium">Annual Premium Amount ($)</label>
              <input type="number" id="gpPremium" class="form-control" step="0.01" value="${pricing.annualPremium}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="gpStart">Policy Start Date <span class="required-star">*</span></label>
              <input type="date" id="gpStart" class="form-control" value="${today}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="gpEnd">Policy End Date <span class="required-star">*</span></label>
              <input type="date" id="gpEnd" class="form-control" value="${defaultEnd}" required />
            </div>
            ${isRenewalMode ? `
              <div class="form-group full-width">
                <label class="form-label" for="gpReason">Renewal / Replacement Authorization Reason <span class="required-star">*</span></label>
                <input type="text" id="gpReason" class="form-control" placeholder="e.g., Authorized term renewal / replacement endorsement..." required />
              </div>
            ` : ''}
          </form>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" onclick="AppUtils.closeModal()">Cancel</button>
          <button type="submit" form="generatePolicyForm" class="btn btn-success">Issue Policy Certificate</button>
        `,
        onReady: ({ close }) => {
          document.getElementById('generatePolicyForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const startDate = document.getElementById('gpStart').value;
            const endDate = document.getElementById('gpEnd').value;
            const coverageAmount = Number(document.getElementById('gpCoverage').value);
            const premiumAmount = Number(document.getElementById('gpPremium').value);
            const replacementReason = document.getElementById('gpReason')?.value.trim() || '';

            if (!startDate || !endDate || endDate <= startDate || coverageAmount <= 0 || premiumAmount <= 0) {
              global.AppUtils.showToast('Invalid Dates or Amounts', 'Verify policy start/end dates and coverage/premium values.', 'error');
              return;
            }
            if (isRenewalMode && !replacementReason) {
              global.AppUtils.showToast('Authorization Required', 'Enter a reason to issue a renewal or replacement policy.', 'error');
              return;
            }

            // Mark prior active policy as Expired when replaced
            if (isRenewalMode && existing.length) {
              existing.forEach((oldPol) => {
                if (oldPol.status === 'Active' || oldPol.status === 'Pending Issuance') {
                  const oldHist = [...(oldPol.history || []), { date: today, action: 'Replaced', by: user?.fullName || 'Underwriter', note: `Replaced by ${generatedNumber}: ${replacementReason}` }];
                  global.StorageService.updateRecord('policies', oldPol.id, { status: 'Expired', history: oldHist });
                }
              });
            }

            const newPolicy = {
              id: global.StorageService.generateUniqueId('POL-', 'policies', 'id', 1001),
              policyNumber: generatedNumber,
              applicationId: app.id,
              policyholderName: app.fullName,
              insuranceType: app.insuranceType,
              coverageAmount,
              premiumAmount,
              monthlyPremium: Number((premiumAmount / 12).toFixed(2)),
              startDate,
              endDate,
              durationYears: app.policyDuration,
              status: document.getElementById('gpStatus').value,
              issuanceDate: today,
              underwriterDetails: {
                name: user ? user.fullName : app.assignedUnderwriter,
                employeeId: user ? user.employeeId : 'EMP-101',
                role: user ? user.role : 'Underwriter'
              },
              isRenewalOrReplacement: isRenewalMode,
              replacementReason,
              history: [
                {
                  date: today,
                  action: isRenewalMode ? 'Renewal / Replacement Issued' : 'Policy Issued',
                  by: user ? user.fullName : 'Underwriter',
                  note: isRenewalMode ? replacementReason : `Initial ${app.policyDuration}-year policy issued.`
                }
              ]
            };

            global.StorageService.addRecord('policies', newPolicy);
            global.TimelineService.addEvent(
              app.id,
              'Policy Generated',
              `Policy ${newPolicy.policyNumber} (${newPolicy.status}) issued for ${global.AppUtils.formatCurrency(coverageAmount)} coverage.`
            );
            global.NotificationService.push(
              'policy_issued',
              `Policy ${newPolicy.policyNumber} Issued`,
              `${app.insuranceType} policy generated for ${app.fullName} (${app.id}).`,
              app.id
            );
            global.AppRouter.refreshGlobalCounters();
            global.AppUtils.showToast('Policy Issued', `Policy ${newPolicy.policyNumber} generated successfully.`, 'success');
            close();
            this.render(container);
          });
        }
      });
    },

    openPolicyDetailsModal(policyId) {
      const p = global.StorageService.getById('policies', policyId);
      if (!p) return;

      global.AppUtils.openModal({
        title: `Policy Certificate – ${p.policyNumber}`,
        size: 'lg',
        bodyHtml: `
          <div class="policy-certificate">
            <div class="policy-certificate-header">
              <div>
                <div class="text-cyan fw-700" style="font-size:0.85rem;text-transform:uppercase;letter-spacing:0.06em;">UnderwritePro Insurance Certificate (Demo)</div>
                <h2 class="mt-1">${global.AppUtils.escapeHtml(p.policyNumber)}</h2>
                <p class="text-muted">Linked Application: <span class="font-mono">${p.applicationId}</span></p>
              </div>
              ${global.AppUtils.getStatusBadge(p.status)}
            </div>

            <div class="kv-grid mb-3">
              <div class="kv-item"><div class="kv-label">Policyholder</div><div class="kv-value">${global.AppUtils.escapeHtml(p.policyholderName)}</div></div>
              <div class="kv-item"><div class="kv-label">Insurance Product</div><div class="kv-value">${global.AppUtils.escapeHtml(p.insuranceType)}</div></div>
              <div class="kv-item"><div class="kv-label">Coverage Amount</div><div class="kv-value">${global.AppUtils.formatCurrency(p.coverageAmount)}</div></div>
              <div class="kv-item"><div class="kv-label">Annual / Monthly Premium</div><div class="kv-value text-cyan">${global.AppUtils.formatCurrency(p.premiumAmount)}/yr (${global.AppUtils.formatCurrency(p.monthlyPremium)}/mo)</div></div>
              <div class="kv-item"><div class="kv-label">Policy Start Date</div><div class="kv-value">${global.AppUtils.formatDate(p.startDate)}</div></div>
              <div class="kv-item"><div class="kv-label">Policy End Date</div><div class="kv-value">${global.AppUtils.formatDate(p.endDate)}</div></div>
              <div class="kv-item"><div class="kv-label">Duration / Issuance Date</div><div class="kv-value">${p.durationYears} yr(s) • ${global.AppUtils.formatDate(p.issuanceDate)}</div></div>
              <div class="kv-item"><div class="kv-label">Issuing Underwriter</div><div class="kv-value">${global.AppUtils.escapeHtml(p.underwriterDetails?.name || 'Underwriter')} (${global.AppUtils.escapeHtml(p.underwriterDetails?.employeeId || '')})</div></div>
            </div>

            ${p.isRenewalOrReplacement ? `
              <div class="notice-banner notice-info mb-3">
                <span><strong>Renewal/Replacement Record:</strong> ${global.AppUtils.escapeHtml(p.replacementReason)}</span>
              </div>
            ` : ''}

            <h4 class="mb-2">Policy Lifecycle History</h4>
            <div class="table-wrapper">
              <table class="data-table">
                <thead><tr><th>Date</th><th>Action</th><th>Responsible User</th><th>Notes</th></tr></thead>
                <tbody>
                  ${(p.history || []).map((h) => `
                    <tr>
                      <td>${global.AppUtils.formatDate(h.date)}</td>
                      <td class="cell-primary">${global.AppUtils.escapeHtml(h.action)}</td>
                      <td>${global.AppUtils.escapeHtml(h.by)}</td>
                      <td>${global.AppUtils.escapeHtml(h.note)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn btn-outline" id="polModalPrintBtn">${global.UIcons.icon('printer', 15)} Print Policy</button>
          <button type="button" class="btn btn-primary" id="polModalPdfBtn">${global.UIcons.icon('download', 15)} Download PDF</button>
          <button type="button" class="btn btn-secondary" onclick="AppUtils.closeModal()">Close</button>
        `,
        onReady: () => {
          document.getElementById('polModalPrintBtn').addEventListener('click', () => global.print());
          document.getElementById('polModalPdfBtn').addEventListener('click', () => this.downloadPolicyPdf(p.id));
        }
      });
    },

    downloadPolicyPdf(policyId) {
      const p = global.StorageService.getById('policies', policyId);
      if (!p) return;
      global.PdfExporter.downloadDocument({
        fileName: `${p.policyNumber}_Certificate.pdf`,
        title: `UnderwritePro Insurance Policy – ${p.policyNumber}`,
        subtitle: `Status: ${p.status} | Issued: ${p.issuanceDate} | Educational Demo Certificate`,
        sections: [
          {
            heading: 'Policyholder & Coverage Schedule',
            lines: [
              `Policy Number: ${p.policyNumber}`,
              `Application ID: ${p.applicationId}`,
              `Policyholder Name: ${p.policyholderName}`,
              `Insurance Type: ${p.insuranceType}`,
              `Coverage Amount: ${global.AppUtils.formatCurrency(p.coverageAmount)}`,
              `Annual Premium: ${global.AppUtils.formatCurrency(p.premiumAmount)} (${global.AppUtils.formatCurrency(p.monthlyPremium)}/month)`,
              `Effective Term: ${p.startDate} to ${p.endDate} (${p.durationYears} year(s))`,
              `Issuing Underwriter: ${p.underwriterDetails?.name || 'N/A'} (${p.underwriterDetails?.employeeId || ''} - ${p.underwriterDetails?.role || ''})`
            ]
          },
          {
            heading: 'Policy Lifecycle History',
            lines: (p.history || []).map((h) => `${h.date} | ${h.action} (${h.by}): ${h.note}`)
          },
          {
            heading: 'Demonstration Notice',
            lines: ['This document was generated by the UnderwritePro educational frontend prototype using illustrative rates and fictional records.']
          }
        ]
      });
      global.AppUtils.showToast('Policy PDF Downloaded', `${p.policyNumber}_Certificate.pdf generated.`, 'success');
    }
  };

  global.PoliciesModule = PoliciesModule;
})(window);
