/* ==========================================================================
   UnderwritePro - Underwriting Decision Management Module
   Supports: Approve, Decline, Request More Info, Refer to Senior, Counter Offer
   ========================================================================== */

(function (global) {
  'use strict';

  const DECISION_TYPES = [
    'Approve',
    'Decline',
    'Request More Info',
    'Refer to Senior',
    'Counter Offer'
  ];

  const DecisionsModule = {
    selectedAppId: null,
    filterStatus: '',

    render(container, params = {}) {
      const apps = global.StorageService.getCollection('applications');
      const decisions = global.StorageService.getCollection('decisions');
      const currentUser = global.AuthService.getCurrentUser();

      if (!apps.length) {
        container.innerHTML = `<div class="card"><div class="empty-state"><h4>No Applications Available</h4></div></div>`;
        return;
      }

      if (params.applicationId) this.selectedAppId = params.applicationId;
      if (!this.selectedAppId || !apps.some((a) => a.id === this.selectedAppId)) {
        const actionable = apps.find((a) => ['Under Review', 'Submitted', 'Pending', 'More Info Required'].includes(a.status));
        this.selectedAppId = actionable ? actionable.id : apps[0].id;
      }

      const app = apps.find((a) => a.id === this.selectedAppId);
      const compliance = global.GuidelinesModule.evaluateApplication(app);
      const pricing = app.pricingEstimate || global.PricingModule.calculateForApplication(app);
      const appDecisions = decisions
        .filter((d) => d.applicationId === app.id)
        .sort((a, b) => new Date(b.createdAt || b.decisionDate) - new Date(a.createdAt || a.decisionDate));

      const filteredApps = apps.filter((a) => !this.filterStatus || a.status === this.filterStatus);
      const today = new Date().toISOString().slice(0, 10);

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Decision Management</h2>
              <p>Review risk scores, guideline compliance &amp; pricing to record formal underwriting decisions</p>
            </div>
            <div class="section-actions">
              <button type="button" class="btn btn-outline" id="decInspectAppBtn">Open Full Application File</button>
              <button type="button" class="btn btn-secondary" id="decToPoliciesBtn">${global.UIcons.icon('policies', 16)} Policy Issuance</button>
            </div>
          </div>

          <div class="charts-grid-2" style="grid-template-columns:1.05fr 1.2fr;align-items:start;">
            <!-- Left: Application Queue & Selected Summary -->
            <div style="display:flex;flex-direction:column;gap:16px;">
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">Select Application for Decision</h3>
                    <p class="card-subtitle">Click any row to load into the underwriting decision desk</p>
                  </div>
                  <select id="decQueueFilter" class="form-control" style="width:auto;min-width:150px;padding:6px 10px;">
                    <option value="">All Statuses</option>
                    ${['Submitted', 'Under Review', 'Pending', 'More Info Required', 'Approved', 'Declined'].map((s) => `
                      <option value="${s}" ${this.filterStatus === s ? 'selected' : ''}>${s}</option>
                    `).join('')}
                  </select>
                </div>
                <div class="table-wrapper" style="max-height:360px;overflow-y:auto;">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Applicant</th>
                        <th>Risk</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${filteredApps.map((a) => `
                        <tr data-dec-select="${a.id}" style="cursor:pointer;${a.id === app.id ? 'background:var(--light-cyan-soft);' : ''}">
                          <td class="font-mono fw-600">${a.id}</td>
                          <td>
                            <div class="cell-primary">${global.AppUtils.escapeHtml(a.fullName)}</div>
                            <div class="cell-sub">${global.AppUtils.escapeHtml(a.insuranceType)}</div>
                          </td>
                          <td>${global.AppUtils.getRiskBadge(a.riskLevel, a.riskScore)}</td>
                          <td>${global.AppUtils.getStatusBadge(a.status)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Selected Application Snapshot -->
              <div class="card">
                <div class="card-header">
                  <h3 class="card-title">Selected File: ${app.id}</h3>
                  ${global.AppUtils.getStatusBadge(app.status)}
                </div>
                <div class="card-body">
                  <div class="kv-grid mb-3">
                    <div class="kv-item"><div class="kv-label">Applicant</div><div class="kv-value">${global.AppUtils.escapeHtml(app.fullName)}</div></div>
                    <div class="kv-item"><div class="kv-label">Insurance Type</div><div class="kv-value">${global.AppUtils.escapeHtml(app.insuranceType)}</div></div>
                    <div class="kv-item"><div class="kv-label">Risk Score / Level</div><div class="kv-value">${global.AppUtils.getRiskBadge(app.riskLevel, app.riskScore)}</div></div>
                    <div class="kv-item"><div class="kv-label">Assigned Underwriter</div><div class="kv-value">${global.AppUtils.escapeHtml(app.assignedUnderwriter)}</div></div>
                    <div class="kv-item"><div class="kv-label">Requested Coverage</div><div class="kv-value">${global.AppUtils.formatCurrency(app.coverageAmount)}</div></div>
                    <div class="kv-item"><div class="kv-label">Estimated Annual Premium</div><div class="kv-value text-cyan">${global.AppUtils.formatCurrency(pricing.annualPremium)}/yr</div></div>
                  </div>
                  <h4 style="font-size:0.88rem;margin-bottom:8px;">Guideline Compliance Result</h4>
                  ${global.GuidelinesModule.renderEvaluationHtml(compliance)}
                </div>
              </div>
            </div>

            <!-- Right: Decision Form + History -->
            <div style="display:flex;flex-direction:column;gap:16px;">
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">Record Underwriting Decision</h3>
                    <p class="card-subtitle">All five decision paths automatically update application status, timeline &amp; notifications</p>
                  </div>
                </div>
                <form id="decisionForm" class="card-body" novalidate>
                  <div class="form-grid">
                    <div class="form-group">
                      <label class="form-label" for="decType">Decision Type <span class="required-star">*</span></label>
                      <select id="decType" class="form-control" required>
                        ${DECISION_TYPES.map((t) => `<option value="${t}">${t}</option>`).join('')}
                      </select>
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="decDate">Decision Date <span class="required-star">*</span></label>
                      <input type="date" id="decDate" class="form-control" value="${today}" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="decUnderwriter">Underwriter Name <span class="required-star">*</span></label>
                      <input type="text" id="decUnderwriter" class="form-control" value="${global.AppUtils.escapeHtml(currentUser ? currentUser.fullName : app.assignedUnderwriter)}" required />
                    </div>
                    <div class="form-group">
                      <label class="form-label" for="decConditions">Additional Conditions</label>
                      <input type="text" id="decConditions" class="form-control" placeholder="e.g., Deductible rider or exclusion..." />
                    </div>
                    <div class="form-group full-width">
                      <label class="form-label" for="decReason">Decision Reason <span class="required-star" id="decReasonStar">*</span></label>
                      <textarea id="decReason" class="form-control" placeholder="Explain underwriting rationale clearly..." required></textarea>
                    </div>

                    <!-- Conditional Follow-up Info -->
                    <div class="form-group full-width" id="decFollowUpWrap" style="display:none;">
                      <label class="form-label" for="decFollowUp">Required Follow-Up Information <span class="required-star">*</span></label>
                      <textarea id="decFollowUp" class="form-control" placeholder="Specify missing documents or applicant clarifications needed..."></textarea>
                    </div>

                    <!-- Conditional Counter Offer Fields -->
                    <div class="conditional-block" id="decCounterOfferWrap" style="display:none;">
                      <h4>Counter Offer Terms</h4>
                      <div class="form-grid">
                        <div class="form-group">
                          <label class="form-label" for="decCounterCoverage">Revised Coverage Amount ($) <span class="required-star">*</span></label>
                          <input type="number" id="decCounterCoverage" class="form-control" min="5000" step="5000" value="${Math.round(app.coverageAmount * 0.75)}" />
                        </div>
                        <div class="form-group">
                          <label class="form-label" for="decCounterAmount">Counter Offer Annual Premium ($) <span class="required-star">*</span></label>
                          <input type="number" id="decCounterAmount" class="form-control" min="50" step="10" value="${Math.round(pricing.annualPremium * 1.15)}" />
                        </div>
                      </div>
                    </div>

                    <div class="form-group full-width">
                      <label class="form-label" for="decComments">Underwriter Comments</label>
                      <textarea id="decComments" class="form-control" placeholder="Additional context for audit log or senior review..."></textarea>
                    </div>
                  </div>

                  <div id="decWarningNotice" class="notice-banner notice-warning mt-2" style="display:none;"></div>

                  <div class="mt-3 flex-between">
                    <span class="text-muted" style="font-size:0.78rem;">Current Status: <strong>${app.status}</strong></span>
                    <button type="submit" class="btn btn-primary" id="decSubmitBtn">Submit Underwriting Decision</button>
                  </div>
                </form>
              </div>

              <!-- Decision History for Selected Application -->
              <div class="card">
                <div class="card-header">
                  <div>
                    <h3 class="card-title">Decision History (${app.id})</h3>
                    <p class="card-subtitle">Audit trail of previous &amp; current underwriting decisions</p>
                  </div>
                </div>
                <div class="table-wrapper">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Decision</th>
                        <th>Status Transition</th>
                        <th>Underwriter</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${appDecisions.length ? appDecisions.map((d) => `
                        <tr>
                          <td>${global.AppUtils.formatDate(d.decisionDate)}</td>
                          <td><span class="badge badge-cyan">${global.AppUtils.escapeHtml(d.decisionType)}</span></td>
                          <td><span class="text-muted">${d.previousStatus}</span> &rarr; <strong>${d.newStatus}</strong></td>
                          <td>${global.AppUtils.escapeHtml(d.underwriterName)}</td>
                          <td>
                            <div class="cell-primary">${global.AppUtils.escapeHtml(d.reason)}</div>
                            ${d.requiredFollowUp ? `<div class="cell-sub">Follow-up: ${global.AppUtils.escapeHtml(d.requiredFollowUp)}</div>` : ''}
                            ${d.counterOfferCoverage ? `
                              <div class="cell-sub">
                                Counter Offer: ${global.AppUtils.formatCurrency(d.counterOfferCoverage)} cov @ ${global.AppUtils.formatCurrency(d.counterOfferAmount)}/yr
                                <span class="badge badge-pending" style="margin-left:4px;">${d.counterOfferStatus}</span>
                                ${d.counterOfferStatus === 'Proposed' ? `<button type="button" class="btn btn-sm btn-success" style="margin-left:6px;padding:2px 8px;" data-accept-counter="${d.id}">Mark Accepted</button>` : ''}
                              </div>
                            ` : ''}
                            ${d.comments ? `<div class="cell-sub">${global.AppUtils.escapeHtml(d.comments)}</div>` : ''}
                          </td>
                        </tr>
                      `).join('') : `<tr><td colspan="5" style="text-align:center;padding:22px;">No decisions recorded yet for ${app.id}.</td></tr>`}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      const typeEl = document.getElementById('decType');
      const followWrap = document.getElementById('decFollowUpWrap');
      const counterWrap = document.getElementById('decCounterOfferWrap');
      const warnBox = document.getElementById('decWarningNotice');

      const syncConditionalDecisionFields = () => {
        const dt = typeEl.value;
        followWrap.style.display = (dt === 'Request More Info' || dt === 'Refer to Senior') ? 'flex' : 'none';
        counterWrap.style.display = dt === 'Counter Offer' ? 'block' : 'none';

        if (dt === 'Approve' && compliance.overallStatus === 'Non-Compliant') {
          warnBox.style.display = 'flex';
          warnBox.innerHTML = '<span><strong>Compliance Warning:</strong> This application currently shows guideline violations. Confirm exception justification in Decision Reason before approving.</span>';
        } else if (dt === 'Decline') {
          warnBox.style.display = 'flex';
          warnBox.innerHTML = '<span><strong>Decline Effect:</strong> Declining sets status to <em>Declined</em> and prevents policy issuance.</span>';
        } else {
          warnBox.style.display = 'none';
        }
      };

      syncConditionalDecisionFields();
      typeEl.addEventListener('change', syncConditionalDecisionFields);

      document.getElementById('decQueueFilter').addEventListener('change', (e) => {
        this.filterStatus = e.target.value;
        this.render(container);
      });

      container.querySelectorAll('[data-dec-select]').forEach((row) => {
        row.addEventListener('click', () => {
          this.selectedAppId = row.getAttribute('data-dec-select');
          this.render(container);
        });
      });

      document.getElementById('decInspectAppBtn').addEventListener('click', () => {
        global.ApplicationsModule.openDetailsModal(app.id);
      });
      document.getElementById('decToPoliciesBtn').addEventListener('click', () => {
        global.AppRouter.navigate('policies');
      });

      // Accept counter offer quick action
      container.querySelectorAll('[data-accept-counter]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const decId = btn.getAttribute('data-accept-counter');
          const dec = global.StorageService.getById('decisions', decId);
          if (!dec) return;
          global.StorageService.updateRecord('decisions', decId, { counterOfferStatus: 'Accepted' });
          global.StorageService.updateRecord('applications', app.id, {
            status: 'Approved',
            coverageAmount: dec.counterOfferCoverage,
            pricingEstimate: Object.assign({}, pricing, {
              finalPremium: dec.counterOfferAmount,
              annualPremium: dec.counterOfferAmount,
              monthlyPremium: Number((dec.counterOfferAmount / 12).toFixed(2)),
              reviewedByUnderwriter: true
            }),
            decisionDate: new Date().toISOString().slice(0, 10),
            updatedAt: new Date().toISOString()
          });
          global.TimelineService.addEvent(app.id, 'Application Approved', `Applicant accepted Counter Offer (${global.AppUtils.formatCurrency(dec.counterOfferCoverage)} cov @ ${global.AppUtils.formatCurrency(dec.counterOfferAmount)}/yr). Status updated to Approved.`);
          global.NotificationService.push('approval', 'Counter Offer Accepted', `${app.id} (${app.fullName}) accepted counter offer and is now Approved for Policy Issuance.`, app.id);
          global.AppUtils.showToast('Counter Offer Accepted', `${app.id} is now Approved and eligible for Policy Issuance.`, 'success');
          this.render(container);
        });
      });

      document.getElementById('decisionForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const decisionType = typeEl.value;
        const decisionDate = document.getElementById('decDate').value;
        const underwriterName = document.getElementById('decUnderwriter').value.trim();
        const reason = document.getElementById('decReason').value.trim();
        const comments = document.getElementById('decComments').value.trim();
        const additionalConditions = document.getElementById('decConditions').value.trim();
        const requiredFollowUp = document.getElementById('decFollowUp').value.trim();
        const counterCov = Number(document.getElementById('decCounterCoverage').value);
        const counterAmt = Number(document.getElementById('decCounterAmount').value);

        if (!underwriterName || !decisionDate || !reason) {
          global.AppUtils.showToast('Validation Error', 'Decision reason, underwriter name, and decision date are required.', 'error');
          return;
        }
        if (decisionType === 'Request More Info' && !requiredFollowUp) {
          global.AppUtils.showToast('Missing Follow-Up Details', 'Please specify the required follow-up information to request.', 'error');
          return;
        }
        if (decisionType === 'Counter Offer' && (!counterCov || counterCov < 1000 || !counterAmt || counterAmt < 50)) {
          global.AppUtils.showToast('Counter Offer Incomplete', 'Please enter valid revised coverage and annual premium amounts.', 'error');
          return;
        }

        const statusMap = {
          'Approve': 'Approved',
          'Decline': 'Declined',
          'Request More Info': 'More Info Required',
          'Refer to Senior': 'Under Review',
          'Counter Offer': 'Pending'
        };
        const newStatus = statusMap[decisionType];
        const previousStatus = app.status;

        const decisionRecord = {
          id: global.StorageService.generateUniqueId('DEC-', 'decisions', 'id', 1001),
          applicationId: app.id,
          decisionType,
          previousStatus,
          newStatus,
          reason,
          underwriterName,
          decisionDate,
          comments,
          additionalConditions,
          requiredFollowUp,
          counterOfferAmount: decisionType === 'Counter Offer' ? counterAmt : null,
          counterOfferCoverage: decisionType === 'Counter Offer' ? counterCov : null,
          counterOfferStatus: decisionType === 'Counter Offer' ? 'Proposed' : 'N/A',
          createdAt: new Date().toISOString()
        };

        global.StorageService.addRecord('decisions', decisionRecord);

        const appPatch = {
          status: newStatus,
          updatedAt: new Date().toISOString(),
          seniorReviewRequired: decisionType === 'Refer to Senior' ? true : app.seniorReviewRequired
        };
        if (decisionType === 'Approve' || decisionType === 'Decline') {
          appPatch.decisionDate = decisionDate;
        }
        global.StorageService.updateRecord('applications', app.id, appPatch);

        // Timeline & Notifications
        global.TimelineService.addEvent(
          app.id,
          'Decision Recorded',
          `Decision: ${decisionType} (${previousStatus} -> ${newStatus}). Reason: ${reason}`,
          underwriterName
        );

        if (decisionType === 'Approve') {
          global.TimelineService.addEvent(app.id, 'Application Approved', 'Application cleared for policy issuance.', underwriterName);
          global.NotificationService.push('approval', 'Application Approved', `${app.id} (${app.fullName}) approved and eligible for policy issuance.`, app.id);
        } else if (decisionType === 'Decline') {
          global.TimelineService.addEvent(app.id, 'Application Declined', `Application declined: ${reason}`, underwriterName);
        } else if (decisionType === 'Request More Info') {
          global.TimelineService.addEvent(app.id, 'Additional Information Requested', `Requested: ${requiredFollowUp}`, underwriterName);
          global.NotificationService.push('missing_documents', 'Additional Info Requested', `${app.id} (${app.fullName}) requires: ${requiredFollowUp}`, app.id);
        } else if (decisionType === 'Refer to Senior') {
          global.NotificationService.push('senior_referral', 'Referred to Senior Underwriter', `${app.id} (${app.fullName}) escalated for senior review.`, app.id);
        } else if (decisionType === 'Counter Offer') {
          global.NotificationService.push('pending_review', 'Counter Offer Issued', `${app.id} counter offer proposed (${global.AppUtils.formatCurrency(counterCov)} cov @ ${global.AppUtils.formatCurrency(counterAmt)}/yr).`, app.id);
        }

        global.AppUtils.showToast('Decision Recorded', `${app.id} updated to ${newStatus} (${decisionType}).`, 'success');
        this.render(container);
      });
    }
  };

  global.DecisionsModule = DecisionsModule;
})(window);
