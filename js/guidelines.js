/* ==========================================================================
   UnderwritePro - Underwriting Guidelines & Automated Compliance Rules Engine
   ========================================================================== */

(function (global) {
  'use strict';

  const INSURANCE_TYPES = [
    'Life Insurance',
    'Health Insurance',
    'Vehicle Insurance',
    'Property Insurance',
    'Travel Insurance'
  ];

  const DOC_CATEGORIES = [
    'Identity Proof',
    'Address Proof',
    'Income Proof',
    'Medical Documents',
    'Previous Insurance Documents',
    'Property Documents',
    'Vehicle Documents',
    'Other Supporting Documents'
  ];

  const GuidelinesModule = {
    filters: { search: '', insuranceType: '', status: '' },

    evaluateApplication(app, overrideScore = null) {
      const guidelines = global.StorageService.getCollection('guidelines')
        .filter((g) => g.insuranceType === app.insuranceType && g.status === 'Active');

      const docs = global.StorageService.getCollection('documents')
        .filter((d) => d.applicationId === app.id);

      const score = overrideScore !== null ? Number(overrideScore) : Number(app.riskScore || 0);
      const age = Number(app.age || 0);
      const coverage = Number(app.coverageAmount || 0);

      if (!guidelines.length) {
        return {
          overallStatus: 'Review Required',
          guidelinesChecked: 0,
          checks: [{
            guidelineName: 'No Active Guidelines Found',
            status: 'warn',
            summary: `No active underwriting guidelines configured for ${app.insuranceType}.`,
            violations: ['Manual senior review required because no active rule set was matched.'],
            missingDocs: []
          }],
          seniorReviewNeeded: score >= 76,
          highRiskFlag: score >= 51
        };
      }

      const checks = [];
      let hasFail = false;
      let hasWarn = false;
      let seniorNeeded = score >= 76;

      guidelines.forEach((g) => {
        const violations = [];
        const warnings = [];
        const missingDocs = [];

        if (age < Number(g.minAge) || age > Number(g.maxAge)) {
          violations.push(`Applicant age (${age}) is outside allowed range (${g.minAge}–${g.maxAge} yrs).`);
        }

        if (coverage < Number(g.minCoverage) || coverage > Number(g.maxCoverage)) {
          violations.push(`Requested coverage (${global.AppUtils.formatCurrency(coverage)}) is outside limit (${global.AppUtils.formatCurrency(g.minCoverage)}–${global.AppUtils.formatCurrency(g.maxCoverage)}).`);
        }

        if (score > Number(g.riskScoreThreshold)) {
          violations.push(`Risk score (${score}/100) exceeds guideline threshold (${g.riskScoreThreshold}/100).`);
          seniorNeeded = true;
        }

        (g.requiredDocuments || []).forEach((reqCat) => {
          const matchedDocs = docs.filter((d) => d.category === reqCat);
          const validDoc = matchedDocs.find((d) => d.status !== 'Rejected' && d.status !== 'Additional Document Required');
          if (!validDoc) {
            missingDocs.push(reqCat);
          } else if (validDoc.status !== 'Verified') {
            warnings.push(`${reqCat} is "${validDoc.status}" (pending verification).`);
          }
        });

        if (missingDocs.length) {
          warnings.push(`Missing/unacceptable required documents: ${missingDocs.join(', ')}.`);
        }

        if (violations.length) hasFail = true;
        if (warnings.length) hasWarn = true;

        const status = violations.length ? 'fail' : warnings.length ? 'warn' : 'pass';
        checks.push({
          guidelineId: g.id,
          guidelineName: g.name,
          status,
          violations,
          warnings,
          missingDocs,
          additionalConditions: g.additionalConditions
        });
      });

      const overallStatus = hasFail ? 'Non-Compliant' : hasWarn ? 'Review Required' : 'Compliant';
      return {
        overallStatus,
        guidelinesChecked: checks.length,
        checks,
        seniorReviewNeeded: seniorNeeded || app.seniorReviewRequired,
        highRiskFlag: score >= 51
      };
    },

    renderEvaluationHtml(evalResult) {
      if (!evalResult) return '';
      return `
        <div class="mb-2 flex-gap">
          <span class="badge ${evalResult.overallStatus === 'Compliant' ? 'badge-approved' : evalResult.overallStatus === 'Non-Compliant' ? 'badge-declined' : 'badge-pending'}">
            Compliance: ${evalResult.overallStatus}
          </span>
          ${evalResult.highRiskFlag ? '<span class="badge badge-risk-high">High-Risk Flagged</span>' : ''}
          ${evalResult.seniorReviewNeeded ? '<span class="badge badge-risk-critical">Senior Review Triggered</span>' : ''}
        </div>
        ${evalResult.checks.map((c) => `
          <div class="compliance-item ${c.status}">
            <div style="flex:1;">
              <div class="fw-700" style="font-size:0.88rem;">${global.AppUtils.escapeHtml(c.guidelineName)} ${c.guidelineId ? `<span class="font-mono text-muted">(${c.guidelineId})</span>` : ''}</div>
              ${c.violations && c.violations.length ? `
                <ul style="margin:6px 0 0 18px;color:var(--critical-text);font-size:0.82rem;">
                  ${c.violations.map((v) => `<li>${global.AppUtils.escapeHtml(v)}</li>`).join('')}
                </ul>
              ` : ''}
              ${c.warnings && c.warnings.length ? `
                <ul style="margin:6px 0 0 18px;color:var(--warning-text);font-size:0.82rem;">
                  ${c.warnings.map((w) => `<li>${global.AppUtils.escapeHtml(w)}</li>`).join('')}
                </ul>
              ` : ''}
              ${(!c.violations?.length && !c.warnings?.length) ? `<div class="text-success" style="font-size:0.82rem;margin-top:4px;">All age, coverage, risk threshold &amp; document rules passed.</div>` : ''}
              ${c.additionalConditions ? `<div class="text-muted" style="font-size:0.77rem;margin-top:4px;">Note: ${global.AppUtils.escapeHtml(c.additionalConditions)}</div>` : ''}
            </div>
            <span class="badge ${c.status === 'pass' ? 'badge-approved' : c.status === 'warn' ? 'badge-pending' : 'badge-declined'}">
              ${c.status === 'pass' ? 'Pass' : c.status === 'warn' ? 'Warning' : 'Violation'}
            </span>
          </div>
        `).join('')}
        <p class="text-muted mt-2" style="font-size:0.75rem;">
          Note: Automated rules assist underwriter review and do not automatically issue or decline real insurance coverage.
        </p>
      `;
    },

    render(container) {
      const guidelines = global.StorageService.getCollection('guidelines');
      const apps = global.StorageService.getCollection('applications');

      const filtered = guidelines.filter((g) => {
        const q = this.filters.search.toLowerCase();
        const matchSearch = !q || g.id.toLowerCase().includes(q) || g.name.toLowerCase().includes(q) || g.description.toLowerCase().includes(q);
        const matchType = !this.filters.insuranceType || g.insuranceType === this.filters.insuranceType;
        const matchStatus = !this.filters.status || g.status === this.filters.status;
        return matchSearch && matchType && matchStatus;
      });

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Underwriting Guidelines &amp; Rules</h2>
              <p>Configure product eligibility rules, thresholds, required documents &amp; test applications</p>
            </div>
            <div class="section-actions">
              <button type="button" class="btn btn-primary" id="addGuidelineBtn">${global.UIcons.icon('plus', 16)} Add Guideline</button>
            </div>
          </div>

          <div class="notice-banner notice-info">
            <span>${global.UIcons.icon('info', 18)}</span>
            <div>
              <strong>Educational Rules Engine:</strong> Guidelines demonstrate automated eligibility and compliance checking. Real insurance underwriting requires regulated actuarial and legal filing rules.
            </div>
          </div>

          <!-- Interactive Automated Compliance Tester -->
          <div class="card mb-3">
            <div class="card-header">
              <div>
                <h3 class="card-title">Automated Guideline Compliance Checker</h3>
                <p class="card-subtitle">Select any application to run live eligibility, threshold &amp; document compliance rules</p>
              </div>
            </div>
            <div class="card-body">
              <div class="flex-gap mb-3">
                <select id="glCheckAppSelect" class="form-control" style="max-width:460px;">
                  ${apps.map((a) => `<option value="${a.id}">${a.id} — ${global.AppUtils.escapeHtml(a.fullName)} (${a.insuranceType}, Risk ${a.riskScore})</option>`).join('')}
                </select>
                <button type="button" class="btn btn-outline" id="glRunCheckBtn">Run Automated Check</button>
              </div>
              <div id="glComplianceOutput"></div>
            </div>
          </div>

          <!-- Filters -->
          <div class="filter-toolbar">
            <div class="filter-field filter-search">
              <label for="glSearch">Search Guidelines</label>
              <input type="search" id="glSearch" class="form-control" placeholder="Search ID, name or criteria..." value="${global.AppUtils.escapeHtml(this.filters.search)}" />
            </div>
            <div class="filter-field">
              <label for="glTypeFilter">Insurance Type</label>
              <select id="glTypeFilter" class="form-control">
                <option value="">All Categories</option>
                ${INSURANCE_TYPES.map((t) => `<option value="${t}" ${this.filters.insuranceType === t ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="glStatusFilter">Guideline Status</label>
              <select id="glStatusFilter" class="form-control">
                <option value="">All Statuses</option>
                <option value="Active" ${this.filters.status === 'Active' ? 'selected' : ''}>Active</option>
                <option value="Inactive" ${this.filters.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
              </select>
            </div>
          </div>

          <!-- Guidelines Table -->
          <div class="card">
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Guideline Name</th>
                    <th>Insurance Type</th>
                    <th>Age Range</th>
                    <th>Coverage Limits</th>
                    <th>Max Risk Score</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length ? filtered.map((g) => `
                    <tr>
                      <td class="font-mono fw-600">${global.AppUtils.escapeHtml(g.id)}</td>
                      <td>
                        <div class="cell-primary">${global.AppUtils.escapeHtml(g.name)}</div>
                        <div class="cell-sub">${(g.requiredDocuments || []).length} required docs • Updated ${global.AppUtils.formatDate(g.lastUpdatedDate)}</div>
                      </td>
                      <td><span class="badge badge-cyan">${global.AppUtils.escapeHtml(g.insuranceType)}</span></td>
                      <td>${g.minAge} – ${g.maxAge} yrs</td>
                      <td>${global.AppUtils.formatCurrency(g.minCoverage)} – ${global.AppUtils.formatCurrency(g.maxCoverage)}</td>
                      <td class="fw-700">&le; ${g.riskScoreThreshold}</td>
                      <td>${global.AppUtils.getStatusBadge(g.status)}</td>
                      <td>
                        <div class="table-actions">
                          <button type="button" class="btn btn-sm btn-secondary" data-gl-view="${g.id}" title="View Details">View</button>
                          <button type="button" class="btn btn-sm btn-outline" data-gl-edit="${g.id}" title="Edit">Edit</button>
                          <button type="button" class="btn btn-sm ${g.status === 'Active' ? 'btn-warning' : 'btn-success'}" data-gl-toggle="${g.id}">
                            ${g.status === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                          <button type="button" class="btn btn-sm btn-danger" data-gl-delete="${g.id}" title="Delete">${global.UIcons.icon('trash', 14)}</button>
                        </div>
                      </td>
                    </tr>
                  `).join('') : `<tr><td colspan="8" style="text-align:center;padding:28px;">No guidelines match your filters.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      const runCheck = () => {
        const appId = document.getElementById('glCheckAppSelect')?.value;
        const app = apps.find((a) => a.id === appId);
        const out = document.getElementById('glComplianceOutput');
        if (!app || !out) return;
        const res = this.evaluateApplication(app);
        global.TimelineService.addEvent(app.id, 'Underwriting Guidelines Checked', `Automated rules engine result: ${res.overallStatus} (${res.guidelinesChecked} guideline(s)).`);
        out.innerHTML = this.renderEvaluationHtml(res);
      };

      // Show initial check without adding timeline spam until button clicked
      const initApp = apps[0];
      if (initApp) {
        document.getElementById('glComplianceOutput').innerHTML = this.renderEvaluationHtml(this.evaluateApplication(initApp));
      }

      document.getElementById('glRunCheckBtn')?.addEventListener('click', () => {
        runCheck();
        global.AppUtils.showToast('Guidelines Checked', 'Compliance check executed and recorded to timeline.', 'info');
      });
      document.getElementById('glCheckAppSelect')?.addEventListener('change', () => {
        const app = apps.find((a) => a.id === document.getElementById('glCheckAppSelect').value);
        if (app) document.getElementById('glComplianceOutput').innerHTML = this.renderEvaluationHtml(this.evaluateApplication(app));
      });

      document.getElementById('addGuidelineBtn').addEventListener('click', () => this.openFormModal(null, container));
      document.getElementById('glSearch').addEventListener('input', (e) => {
        this.filters.search = e.target.value;
        this.render(container);
      });
      document.getElementById('glTypeFilter').addEventListener('change', (e) => {
        this.filters.insuranceType = e.target.value;
        this.render(container);
      });
      document.getElementById('glStatusFilter').addEventListener('change', (e) => {
        this.filters.status = e.target.value;
        this.render(container);
      });

      container.querySelectorAll('[data-gl-view]').forEach((btn) => {
        btn.addEventListener('click', () => this.openDetailsModal(btn.getAttribute('data-gl-view')));
      });
      container.querySelectorAll('[data-gl-edit]').forEach((btn) => {
        btn.addEventListener('click', () => this.openFormModal(btn.getAttribute('data-gl-edit'), container));
      });
      container.querySelectorAll('[data-gl-toggle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-gl-toggle');
          const item = global.StorageService.getById('guidelines', id);
          if (!item) return;
          const nextStatus = item.status === 'Active' ? 'Inactive' : 'Active';
          global.StorageService.updateRecord('guidelines', id, {
            status: nextStatus,
            lastUpdatedDate: new Date().toISOString().slice(0, 10)
          });
          global.AppUtils.showToast('Guideline Updated', `${item.name} is now ${nextStatus}.`, 'success');
          this.render(container);
        });
      });
      container.querySelectorAll('[data-gl-delete]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-gl-delete');
          const item = global.StorageService.getById('guidelines', id);
          global.AppUtils.confirmAction({
            title: `Delete Guideline ${id}?`,
            message: `Are you sure you want to delete "${item?.name}"?`,
            confirmLabel: 'Delete Guideline',
            onConfirm: () => {
              global.StorageService.deleteRecord('guidelines', id);
              global.AppUtils.showToast('Guideline Deleted', `${id} removed.`, 'info');
              this.render(container);
            }
          });
        });
      });
    },

    openDetailsModal(id) {
      const g = global.StorageService.getById('guidelines', id);
      if (!g) return;
      global.AppUtils.openModal({
        title: `Guideline Details – ${g.id}`,
        size: 'lg',
        bodyHtml: `
          <div class="flex-between mb-3">
            <div>
              <h3>${global.AppUtils.escapeHtml(g.name)}</h3>
              <p class="text-muted">${global.AppUtils.escapeHtml(g.description)}</p>
            </div>
            <div class="flex-gap">
              <span class="badge badge-cyan">${global.AppUtils.escapeHtml(g.insuranceType)}</span>
              ${global.AppUtils.getStatusBadge(g.status)}
            </div>
          </div>
          <div class="kv-grid mb-3">
            <div class="kv-item"><div class="kv-label">Age Range</div><div class="kv-value">${g.minAge} – ${g.maxAge} years</div></div>
            <div class="kv-item"><div class="kv-label">Coverage Limits</div><div class="kv-value">${global.AppUtils.formatCurrency(g.minCoverage)} – ${global.AppUtils.formatCurrency(g.maxCoverage)}</div></div>
            <div class="kv-item"><div class="kv-label">Risk Score Threshold</div><div class="kv-value">&le; ${g.riskScoreThreshold} / 100</div></div>
            <div class="kv-item"><div class="kv-label">Created / Updated</div><div class="kv-value">${global.AppUtils.formatDate(g.createdDate)} / ${global.AppUtils.formatDate(g.lastUpdatedDate)}</div></div>
          </div>
          <div class="kv-item mb-3">
            <div class="kv-label">Eligibility Criteria</div>
            <div class="kv-value" style="font-weight:500;">${global.AppUtils.escapeHtml(g.eligibilityCriteria)}</div>
          </div>
          <div class="kv-item mb-3">
            <div class="kv-label">Required Documents</div>
            <div class="flex-gap mt-1">${(g.requiredDocuments || []).map((d) => `<span class="badge badge-cyan">${global.AppUtils.escapeHtml(d)}</span>`).join('')}</div>
          </div>
          <div class="kv-item">
            <div class="kv-label">Additional Conditions</div>
            <div class="kv-value" style="font-weight:500;">${global.AppUtils.escapeHtml(g.additionalConditions || 'None')}</div>
          </div>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary" onclick="AppUtils.closeModal()">Close</button>`
      });
    },

    openFormModal(editId, viewContainer) {
      const existing = editId ? global.StorageService.getById('guidelines', editId) : null;
      const g = existing || {
        name: '', insuranceType: 'Life Insurance', description: '', eligibilityCriteria: '',
        minAge: 18, maxAge: 65, minCoverage: 25000, maxCoverage: 1000000,
        riskScoreThreshold: 60, requiredDocuments: ['Identity Proof'], additionalConditions: '', status: 'Active'
      };

      global.AppUtils.openModal({
        title: existing ? `Edit Guideline (${existing.id})` : 'Add New Underwriting Guideline',
        size: 'lg',
        bodyHtml: `
          <form id="guidelineForm" class="form-grid" novalidate>
            <div class="form-group">
              <label class="form-label" for="glName">Guideline Name <span class="required-star">*</span></label>
              <input type="text" id="glName" class="form-control" value="${global.AppUtils.escapeHtml(g.name)}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="glType">Insurance Type <span class="required-star">*</span></label>
              <select id="glType" class="form-control" required>
                ${INSURANCE_TYPES.map((t) => `<option value="${t}" ${g.insuranceType === t ? 'selected' : ''}>${t}</option>`).join('')}
              </select>
            </div>
            <div class="form-group full-width">
              <label class="form-label" for="glDesc">Description <span class="required-star">*</span></label>
              <textarea id="glDesc" class="form-control" required>${global.AppUtils.escapeHtml(g.description)}</textarea>
            </div>
            <div class="form-group full-width">
              <label class="form-label" for="glEligibility">Eligibility Criteria <span class="required-star">*</span></label>
              <textarea id="glEligibility" class="form-control" required>${global.AppUtils.escapeHtml(g.eligibilityCriteria)}</textarea>
            </div>
            <div class="form-group">
              <label class="form-label" for="glMinAge">Minimum Age</label>
              <input type="number" id="glMinAge" class="form-control" min="0" max="100" value="${g.minAge}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="glMaxAge">Maximum Age</label>
              <input type="number" id="glMaxAge" class="form-control" min="1" max="120" value="${g.maxAge}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="glMinCov">Minimum Coverage ($)</label>
              <input type="number" id="glMinCov" class="form-control" min="1000" step="1000" value="${g.minCoverage}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="glMaxCov">Maximum Coverage ($)</label>
              <input type="number" id="glMaxCov" class="form-control" min="1000" step="1000" value="${g.maxCoverage}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="glRiskMax">Risk Score Threshold (0–100)</label>
              <input type="number" id="glRiskMax" class="form-control" min="0" max="100" value="${g.riskScoreThreshold}" required />
            </div>
            <div class="form-group">
              <label class="form-label" for="glStatus">Guideline Status</label>
              <select id="glStatus" class="form-control">
                <option value="Active" ${g.status === 'Active' ? 'selected' : ''}>Active</option>
                <option value="Inactive" ${g.status === 'Inactive' ? 'selected' : ''}>Inactive</option>
              </select>
            </div>
            <div class="form-group full-width">
              <label class="form-label">Required Supporting Documents</label>
              <div class="checkbox-grid">
                ${DOC_CATEGORIES.map((cat) => `
                  <label class="checkbox-label">
                    <input type="checkbox" name="glReqDocs" value="${cat}" ${(g.requiredDocuments || []).includes(cat) ? 'checked' : ''} />
                    <span>${cat}</span>
                  </label>
                `).join('')}
              </div>
            </div>
            <div class="form-group full-width">
              <label class="form-label" for="glConditions">Additional Conditions</label>
              <textarea id="glConditions" class="form-control">${global.AppUtils.escapeHtml(g.additionalConditions || '')}</textarea>
            </div>
          </form>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" onclick="AppUtils.closeModal()">Cancel</button>
          <button type="submit" form="guidelineForm" class="btn btn-primary">${existing ? 'Save Guideline' : 'Create Guideline'}</button>
        `,
        onReady: ({ close }) => {
          document.getElementById('guidelineForm').addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('glName').value.trim();
            const desc = document.getElementById('glDesc').value.trim();
            const elig = document.getElementById('glEligibility').value.trim();
            const minAge = Number(document.getElementById('glMinAge').value);
            const maxAge = Number(document.getElementById('glMaxAge').value);
            const minCoverage = Number(document.getElementById('glMinCov').value);
            const maxCoverage = Number(document.getElementById('glMaxCov').value);
            const riskScoreThreshold = Number(document.getElementById('glRiskMax').value);

            if (!name || !desc || !elig || minAge > maxAge || minCoverage > maxCoverage) {
              global.AppUtils.showToast('Validation Error', 'Verify required fields and ensure min <= max limits.', 'error');
              return;
            }

            const requiredDocuments = Array.from(document.querySelectorAll('input[name="glReqDocs"]:checked')).map((el) => el.value);
            const today = new Date().toISOString().slice(0, 10);
            const payload = {
              name,
              insuranceType: document.getElementById('glType').value,
              description: desc,
              eligibilityCriteria: elig,
              minAge,
              maxAge,
              minCoverage,
              maxCoverage,
              riskScoreThreshold,
              requiredDocuments,
              additionalConditions: document.getElementById('glConditions').value.trim(),
              status: document.getElementById('glStatus').value,
              lastUpdatedDate: today
            };

            if (existing) {
              global.StorageService.updateRecord('guidelines', existing.id, payload);
              global.AppUtils.showToast('Guideline Updated', `${existing.id} updated.`, 'success');
            } else {
              const newRecord = Object.assign({
                id: global.StorageService.generateUniqueId('GL-', 'guidelines', 'id', 601),
                createdDate: today
              }, payload);
              global.StorageService.addRecord('guidelines', newRecord);
              global.AppUtils.showToast('Guideline Created', `${newRecord.id} added to underwriting rules.`, 'success');
            }
            close();
            this.render(viewContainer);
          });
        }
      });
    }
  };

  global.GuidelinesModule = GuidelinesModule;
})(window);
