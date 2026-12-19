/* ==========================================================================
   UnderwritePro - Policy Pricing Calculation Module
   Sample Demonstration Rates Only - Not Actuarially Validated Insurer Pricing
   ========================================================================== */

(function (global) {
  'use strict';

  const PricingModule = {
    selectedAppId: null,

    calculateForApplication(app, overrides = {}) {
      const prefs = global.StorageService.getPrefs();
      const cfg = prefs.pricingConfig;

      const type = overrides.insuranceType || app.insuranceType;
      const coverage = Number(overrides.coverageAmount ?? app.coverageAmount) || 0;
      const duration = Math.max(1, Number(overrides.policyDuration ?? app.policyDuration) || 1);
      const riskScore = Number(overrides.riskScore ?? app.riskScore) || 0;
      const riskLevel = global.AppUtils.getRiskLevelFromScore(riskScore);

      const baseRatePerThousand = Number(
        overrides.baseRatePerThousand ?? cfg.baseRatesPerThousand[type] ?? 10
      );

      // Base Premium = Coverage Amount * Base Premium Rate (rate expressed per $1,000 coverage annually)
      const basePremium = Number(((coverage / 1000) * baseRatePerThousand).toFixed(2));

      // Risk Adjustment = Base Premium * Risk Loading %
      const defaultLoadingPct = Math.round((cfg.riskLoadings[riskLevel] ?? 0) * 100);
      const riskLoadingPct = Number(overrides.riskLoadingPct ?? defaultLoadingPct);
      const riskAdjustment = Number((basePremium * (riskLoadingPct / 100)).toFixed(2));

      // Applicable Discounts (no prior claims, multi-year duration, verified documents)
      const docs = global.StorageService.getCollection('documents').filter((d) => d.applicationId === app.id);
      const hasVerifiedDocs = docs.some((d) => d.status === 'Verified');
      let autoDiscountPct = 0;
      const discountReasons = [];

      if (app.previousClaimsHistory === 'None') {
        const pct = Math.round((cfg.discounts.noPriorClaims || 0.08) * 100);
        autoDiscountPct += pct;
        discountReasons.push(`No prior claims (-${pct}%)`);
      }
      if (duration >= 3) {
        const pct = Math.round((cfg.discounts.multiYearTerm || 0.05) * 100);
        autoDiscountPct += pct;
        discountReasons.push(`Multi-year commitment (-${pct}%)`);
      }
      if (hasVerifiedDocs) {
        const pct = Math.round((cfg.discounts.verifiedDocs || 0.03) * 100);
        autoDiscountPct += pct;
        discountReasons.push(`Verified documentation (-${pct}%)`);
      }

      const discountPct = Number(overrides.discountPct ?? autoDiscountPct);
      const discounts = Number((basePremium * (discountPct / 100)).toFixed(2));

      // Final Premium = Base Premium + Risk Adjustment - Applicable Discounts
      const finalPremium = Number(Math.max(50, basePremium + riskAdjustment - discounts).toFixed(2));
      const annualPremium = finalPremium;
      const monthlyPremium = Number((annualPremium / 12).toFixed(2));
      const totalTermPremium = Number((annualPremium * duration).toFixed(2));

      return {
        insuranceType: type,
        coverageAmount: coverage,
        policyDuration: duration,
        riskScore,
        riskLevel,
        baseRatePerThousand,
        basePremium,
        riskLoadingPct,
        riskAdjustment,
        discountPct,
        discounts,
        discountReasons,
        finalPremium,
        annualPremium,
        monthlyPremium,
        totalTermPremium,
        calculatedAt: new Date().toISOString().slice(0, 10)
      };
    },

    render(container, params = {}) {
      const apps = global.StorageService.getCollection('applications');
      if (!apps.length) {
        container.innerHTML = `<div class="card"><div class="empty-state"><h4>No Applications Available</h4></div></div>`;
        return;
      }

      if (params.applicationId) this.selectedAppId = params.applicationId;
      if (!this.selectedAppId || !apps.some((a) => a.id === this.selectedAppId)) {
        this.selectedAppId = apps[0].id;
      }

      const app = apps.find((a) => a.id === this.selectedAppId);
      const initial = this.calculateForApplication(app);

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Policy Pricing Calculator</h2>
              <p>Dynamic illustrative premium estimation using configurable sample base rates, risk loadings &amp; discounts</p>
            </div>
            <div class="section-actions">
              <button type="button" class="btn btn-secondary" id="pricingToDecisionBtn">${global.UIcons.icon('decisions', 16)} Review in Decision Mgmt</button>
            </div>
          </div>

          <div class="notice-banner notice-info">
            <span>${global.UIcons.icon('info', 18)}</span>
            <div>
              <strong>Sample Demonstration Rates Only:</strong> All base rates, risk loading percentages, and discounts shown here are illustrative educational assumptions and not real insurer tariffs or actuarially validated pricing.
            </div>
          </div>

          <div class="pricing-layout">
            <!-- Left Controls -->
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Pricing Parameters &amp; Sample Assumptions</h3>
                  <p class="card-subtitle">Select an application or adjust coverage, duration, loading &amp; discounts dynamically</p>
                </div>
              </div>
              <div class="card-body">
                <div class="form-group">
                  <label class="form-label" for="prAppSelect">Application Record</label>
                  <select id="prAppSelect" class="form-control">
                    ${apps.map((a) => `
                      <option value="${a.id}" ${a.id === app.id ? 'selected' : ''}>
                        ${a.id} — ${global.AppUtils.escapeHtml(a.fullName)} (${a.insuranceType} • ${a.riskLevel})
                      </option>
                    `).join('')}
                  </select>
                </div>

                <div class="form-grid">
                  <div class="form-group">
                    <label class="form-label" for="prCoverage">Coverage Amount ($)</label>
                    <input type="number" id="prCoverage" class="form-control" min="5000" step="5000" value="${initial.coverageAmount}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="prDuration">Policy Duration (Years)</label>
                    <input type="number" id="prDuration" class="form-control" min="1" max="40" value="${initial.policyDuration}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="prBaseRate">Sample Base Rate ($ per $1,000)</label>
                    <input type="number" id="prBaseRate" class="form-control" min="0.5" step="0.1" value="${initial.baseRatePerThousand}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="prRiskScore">Applicant Risk Score (0–100)</label>
                    <input type="number" id="prRiskScore" class="form-control" min="0" max="100" value="${initial.riskScore}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="prLoadingPct">Configured Risk Loading (%)</label>
                    <input type="number" id="prLoadingPct" class="form-control" min="0" max="200" step="1" value="${initial.riskLoadingPct}" />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="prDiscountPct">Applicable Discounts (%)</label>
                    <input type="number" id="prDiscountPct" class="form-control" min="0" max="50" step="1" value="${initial.discountPct}" />
                  </div>
                </div>

                <div class="kv-item mt-3">
                  <div class="kv-label">Formula Used (Illustrative)</div>
                  <div style="font-size:0.83rem;color:var(--text-body);">
                    <code>Base Premium = (Coverage / 1,000) &times; Base Rate</code><br />
                    <code>Risk Adjustment = Base Premium &times; Risk Loading %</code><br />
                    <code>Final Premium = Base Premium + Risk Adjustment - Applicable Discounts</code>
                  </div>
                </div>

                <div class="mt-3 flex-between">
                  <button type="button" class="btn btn-secondary" id="prResetAppBtn">Reset to Application Defaults</button>
                  <button type="button" class="btn btn-primary" id="prSaveToAppBtn">${global.UIcons.icon('check', 16)} Save Reviewed Pricing to Application</button>
                </div>
              </div>
            </div>

            <!-- Right Live Quote Breakdown -->
            <div class="pricing-breakdown-card" id="prSummaryCard"></div>
          </div>
        </div>
      `;

      const updateSummary = () => {
        const scoreVal = Number(document.getElementById('prRiskScore').value) || 0;
        const result = this.calculateForApplication(app, {
          coverageAmount: Number(document.getElementById('prCoverage').value) || 0,
          policyDuration: Number(document.getElementById('prDuration').value) || 1,
          baseRatePerThousand: Number(document.getElementById('prBaseRate').value) || 1,
          riskScore: scoreVal,
          riskLoadingPct: Number(document.getElementById('prLoadingPct').value) || 0,
          discountPct: Number(document.getElementById('prDiscountPct').value) || 0
        });

        const summaryEl = document.getElementById('prSummaryCard');
        summaryEl.innerHTML = `
          <div>
            <div class="flex-between mb-3">
              <div>
                <span class="badge badge-cyan" style="background:rgba(207,250,254,0.2);color:#CFFAFE;">Demo Rate Breakdown</span>
                <h3 class="mt-2">${global.AppUtils.escapeHtml(app.fullName)} (${app.id})</h3>
                <p style="color:#CBD5E1;font-size:0.84rem;">${global.AppUtils.escapeHtml(app.insuranceType)} • ${result.policyDuration} Year Term</p>
              </div>
              ${global.AppUtils.getRiskBadge(result.riskLevel, result.riskScore)}
            </div>

            <div class="pricing-line">
              <span>Base Premium (${global.AppUtils.formatCurrency(result.coverageAmount)} @ $${result.baseRatePerThousand}/1k)</span>
              <strong>${global.AppUtils.formatCurrency(result.basePremium)}</strong>
            </div>
            <div class="pricing-line">
              <span>Risk Adjustment (+${result.riskLoadingPct}% loading)</span>
              <strong style="color:#FDE047;">+ ${global.AppUtils.formatCurrency(result.riskAdjustment)}</strong>
            </div>
            <div class="pricing-line">
              <span>Discounts (-${result.discountPct}%)</span>
              <strong style="color:#86EFAC;">- ${global.AppUtils.formatCurrency(result.discounts)}</strong>
            </div>
            ${result.discountReasons.length ? `
              <div style="font-size:0.77rem;color:#94A3B8;padding-top:6px;">
                Auto-detected discount factors: ${global.AppUtils.escapeHtml(result.discountReasons.join(' • '))}
              </div>
            ` : ''}
          </div>

          <div class="pricing-total">
            <div class="flex-between">
              <div>
                <div style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.04em;color:#CFFAFE;">Final Annual Premium</div>
                <div class="pricing-total-amount">${global.AppUtils.formatCurrency(result.finalPremium)}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:0.78rem;color:#CBD5E1;">Monthly Installment</div>
                <div style="font-size:1.35rem;font-weight:700;color:#FFFFFF;">${global.AppUtils.formatCurrency(result.monthlyPremium)}/mo</div>
              </div>
            </div>
            <div class="flex-between mt-2" style="padding-top:8px;border-top:1px solid rgba(255,255,255,0.14);font-size:0.8rem;color:#E2E8F0;">
              <span>Annual Premium: <strong>${global.AppUtils.formatCurrency(result.annualPremium)}</strong></span>
              <span>Estimated ${result.policyDuration}-Yr Total: <strong>${global.AppUtils.formatCurrency(result.totalTermPremium)}</strong></span>
            </div>
            <div class="mt-2" style="font-size:0.75rem;color:#BAE6FD;">
              ${app.pricingEstimate && app.pricingEstimate.reviewedByUnderwriter
                ? `Reviewed pricing saved on ${global.AppUtils.formatDate(app.pricingEstimate.calculatedAt)}.`
                : 'Not yet marked reviewed on this application.'}
            </div>
          </div>
        `;
        return result;
      };

      updateSummary();

      ['prCoverage', 'prDuration', 'prBaseRate', 'prLoadingPct', 'prDiscountPct'].forEach((id) => {
        document.getElementById(id).addEventListener('input', updateSummary);
      });
      document.getElementById('prRiskScore').addEventListener('input', (e) => {
        const s = Number(e.target.value) || 0;
        const level = global.AppUtils.getRiskLevelFromScore(s);
        const cfg = global.StorageService.getPrefs().pricingConfig;
        document.getElementById('prLoadingPct').value = Math.round((cfg.riskLoadings[level] || 0) * 100);
        updateSummary();
      });

      document.getElementById('prAppSelect').addEventListener('change', (e) => {
        this.selectedAppId = e.target.value;
        this.render(container);
      });

      document.getElementById('prResetAppBtn').addEventListener('click', () => this.render(container));

      document.getElementById('prSaveToAppBtn').addEventListener('click', () => {
        const latest = updateSummary();
        global.StorageService.updateRecord('applications', app.id, {
          pricingEstimate: {
            basePremium: latest.basePremium,
            riskAdjustment: latest.riskAdjustment,
            discounts: latest.discounts,
            finalPremium: latest.finalPremium,
            annualPremium: latest.annualPremium,
            monthlyPremium: latest.monthlyPremium,
            calculatedAt: latest.calculatedAt,
            reviewedByUnderwriter: true
          },
          updatedAt: new Date().toISOString()
        });
        global.TimelineService.addEvent(
          app.id,
          'Application Updated',
          `Underwriter reviewed policy pricing: ${global.AppUtils.formatCurrency(latest.annualPremium)}/yr (${global.AppUtils.formatCurrency(latest.monthlyPremium)}/mo).`
        );
        global.AppUtils.showToast('Pricing Saved', `Reviewed premium saved to ${app.id}.`, 'success');
        this.render(container);
      });

      document.getElementById('pricingToDecisionBtn').addEventListener('click', () => {
        global.AppRouter.navigate('decisions', { applicationId: app.id });
      });
    }
  };

  global.PricingModule = PricingModule;
})(window);
