/* ==========================================================================
   UnderwritePro - Weighted Risk Assessment Engine
   Educational Demonstration Only - Illustrative Factors & Scoring Weights
   ========================================================================== */

(function (global) {
  'use strict';

  function clamp(val, min = 0, max = 100) {
    return Math.max(min, Math.min(max, Math.round(val)));
  }

  function scoreAge(age, insuranceType) {
    const a = Number(age) || 35;
    if (insuranceType === 'Vehicle Insurance') {
      if (a < 23) return 75;
      if (a < 28) return 45;
      if (a <= 65) return 18;
      return 52;
    }
    if (insuranceType === 'Life Insurance' || insuranceType === 'Health Insurance') {
      if (a < 30) return 14;
      if (a <= 45) return 22;
      if (a <= 58) return 44;
      if (a <= 68) return 68;
      return 84;
    }
    if (a < 25) return 32;
    if (a <= 60) return 18;
    return 46;
  }

  function scoreOccupation(occupation) {
    const occ = String(occupation || '').toLowerCase();
    if (/stunt|rigging|mining|explosive|offshore|roofer|pilot/.test(occ)) return 84;
    if (/contractor|driver|courier|mechanic|construction|logistics|marine|photographer/.test(occ)) return 46;
    if (/retired|student/.test(occ)) return 36;
    return 16;
  }

  function scoreLifestyle(app) {
    const life = String(app.lifestyleRisk || 'Low').toLowerCase();
    const info = String(app.riskInfo || '').toLowerCase();
    let s = life === 'high' ? 78 : life === 'moderate' ? 44 : 14;
    if (/smoker|tobacco/.test(info) && !/non-smoker|quit/.test(info)) s = Math.max(s, 72);
    return clamp(s);
  }

  function scoreMedical(app) {
    const med = String(app.medicalHistory || '').toLowerCase();
    if (!med || /no chronic|healthy|normal|none/.test(med)) return 14;
    let s = 38;
    if (/diabetes|hypertension|asthma|allergy|sleep apnea|arthroscopy/.test(med)) s = 54;
    if (/cardiac|cancer|stroke|surgery|heart|organ/.test(med)) s = 78;
    if (/controlled|mild/.test(med)) s = Math.max(24, s - 12);
    return clamp(s);
  }

  function scoreIncomeToCoverage(app) {
    const income = Math.max(1, Number(app.annualIncome) || 1);
    const cov = Number(app.coverageAmount) || 0;
    const ratio = cov / income;
    if (app.insuranceType === 'Life Insurance') {
      if (ratio <= 5) return 15;
      if (ratio <= 9) return 32;
      if (ratio <= 14) return 58;
      return 84;
    }
    if (ratio <= 3) return 15;
    if (ratio <= 6) return 34;
    if (ratio <= 10) return 58;
    return 78;
  }

  function scoreObligations(app) {
    const income = Math.max(1, Number(app.annualIncome) || 1);
    const debt = Number(app.financialObligations) || 0;
    const dti = debt / income;
    if (dti <= 0.2) return 14;
    if (dti <= 0.35) return 32;
    if (dti <= 0.5) return 56;
    return 82;
  }

  function scoreClaimsHistory(app) {
    const claims = String(app.previousClaimsHistory || 'None');
    const prev = String(app.previousInsuranceDetails || '').toLowerCase();
    let base = claims === 'None' ? 10 : claims === '1 Claim' ? 46 : 84;
    if (/lapsed|declined|non-renewed/.test(prev)) base = Math.min(96, base + 14);
    return base;
  }

  function scoreProductSpecific(app) {
    const type = app.insuranceType;
    if (type === 'Property Insurance') {
      const loc = String(app.propertyLocation || '').toLowerCase();
      const cond = String(app.propertyCondition || '').toLowerCase();
      const env = String(app.environmentalExposure || '').toLowerCase();
      let s = 18;
      if (/coastal|hurricane|flood|tornado|hail/.test(loc + ' ' + env)) s += 26;
      if (/wildfire|extreme/.test(loc + ' ' + env)) s += 55;
      if (/fair|poor|wood shingle/.test(cond)) s += 26;
      if (/excellent/.test(cond)) s -= 6;
      return clamp(s);
    }
    if (type === 'Vehicle Insurance') {
      const drv = String(app.drivingRecord || '').toLowerCase();
      const cond = String(app.vehicleCondition || '').toLowerCase();
      let s = 16;
      if (/speeding|at-fault|dui|suspended|accident/.test(drv)) s += 46;
      else if (/citation|minor/.test(drv)) s += 18;
      if (/fair|poor/.test(cond)) s += 22;
      if (/high annual|28,000/.test(String(app.riskInfo || '').toLowerCase())) s += 16;
      return clamp(s);
    }
    if (type === 'Travel Insurance') {
      const dest = String(app.travelDestination || '').toLowerCase();
      const purp = String(app.travelPurpose || '').toLowerCase();
      let s = 14;
      if (/altitude|trekking|adventure|ski|extreme/.test(dest + ' ' + purp + ' ' + (app.riskInfo || '').toLowerCase())) s += 42;
      return clamp(s);
    }
    // Life / Health duration & existing coverage
    const dur = Number(app.policyDuration) || 1;
    return dur >= 20 ? 28 : dur >= 10 ? 22 : 16;
  }

  const RiskAssessmentModule = {
    selectedAppId: null,
    draftFactors: null,

    evaluateFactors(app, customWeights = null, factorOverrides = null) {
      const prefs = global.StorageService.getPrefs();
      const w = Object.assign({}, prefs.riskWeights, customWeights || {});
      const type = app.insuranceType;

      // Only evaluate factors relevant to the selected insurance type
      const candidates = [
        { category: 'Personal', key: 'age', label: 'Applicant Age', rawValue: `${app.age} years`, factorScore: scoreAge(app.age, type), rawWeight: Number(w.age) || 15 },
        { category: 'Personal', key: 'occupation', label: 'Occupation Hazard', rawValue: app.occupation || 'Not specified', factorScore: scoreOccupation(app.occupation), rawWeight: Number(w.occupation) || 10 },
        { category: 'Personal', key: 'lifestyle', label: 'Lifestyle Risk Profile', rawValue: app.lifestyleRisk || 'Low', factorScore: scoreLifestyle(app), rawWeight: Number(w.lifestyle) || 10 }
      ];

      if (type === 'Life Insurance' || type === 'Health Insurance' || type === 'Travel Insurance') {
        candidates.push({
          category: 'Personal',
          key: 'medical',
          label: 'Medical History Disclosure',
          rawValue: (app.medicalHistory || 'None reported').slice(0, 60),
          factorScore: scoreMedical(app),
          rawWeight: Number(w.medical) || 15
        });
      }

      candidates.push(
        {
          category: 'Financial',
          key: 'incomeToCoverage',
          label: 'Income-to-Coverage Relationship',
          rawValue: `${global.AppUtils.formatCurrency(app.annualIncome)} income / ${global.AppUtils.formatCurrency(app.coverageAmount)} cov`,
          factorScore: scoreIncomeToCoverage(app),
          rawWeight: Number(w.incomeToCoverage) || 15
        },
        {
          category: 'Financial',
          key: 'obligations',
          label: 'Financial Obligations Ratio',
          rawValue: `${global.AppUtils.formatCurrency(app.financialObligations)} obligations`,
          factorScore: scoreObligations(app),
          rawWeight: Number(w.obligations) || 10
        },
        {
          category: 'Insurance',
          key: 'claimsHistory',
          label: 'Previous Claims & Insurance History',
          rawValue: app.previousClaimsHistory || 'None',
          factorScore: scoreClaimsHistory(app),
          rawWeight: Number(w.claimsHistory) || 15
        }
      );

      if (type === 'Property Insurance') {
        candidates.push({
          category: 'Property',
          key: 'productSpecific',
          label: 'Property Location, Condition & Hazard',
          rawValue: `${app.propertyLocation || 'Standard'} • ${app.environmentalExposure || 'Low'}`,
          factorScore: scoreProductSpecific(app),
          rawWeight: Number(w.productSpecific) || 15
        });
      } else if (type === 'Vehicle Insurance') {
        candidates.push({
          category: 'Insurance',
          key: 'productSpecific',
          label: 'Driving Record & Vehicle Condition',
          rawValue: app.drivingRecord || app.vehicleCondition || 'Standard',
          factorScore: scoreProductSpecific(app),
          rawWeight: Number(w.productSpecific) || 15
        });
      } else if (type === 'Travel Insurance') {
        candidates.push({
          category: 'Insurance',
          key: 'productSpecific',
          label: 'Destination & Activity Exposure',
          rawValue: app.travelDestination || app.travelPurpose || 'Standard travel',
          factorScore: scoreProductSpecific(app),
          rawWeight: Number(w.productSpecific) || 10
        });
      } else {
        candidates.push({
          category: 'Insurance',
          key: 'productSpecific',
          label: 'Policy Term & Existing Coverage Load',
          rawValue: `${app.policyDuration || 1} yr term`,
          factorScore: scoreProductSpecific(app),
          rawWeight: Number(w.productSpecific) || 10
        });
      }

      // Apply manual overrides if underwriter adjusted factor scores/weights
      if (factorOverrides) {
        candidates.forEach((f) => {
          if (factorOverrides[f.key]) {
            if (factorOverrides[f.key].factorScore !== undefined) {
              f.factorScore = clamp(factorOverrides[f.key].factorScore);
            }
            if (factorOverrides[f.key].rawWeight !== undefined) {
              f.rawWeight = Math.max(1, Number(factorOverrides[f.key].rawWeight) || 1);
            }
          }
        });
      }

      const totalWeight = candidates.reduce((s, f) => s + f.rawWeight, 0) || 1;
      let weightedSum = 0;

      const factors = candidates.map((f) => {
        const normalizedWeight = Number(((f.rawWeight / totalWeight) * 100).toFixed(1));
        const contrib = Number(((f.factorScore * normalizedWeight) / 100).toFixed(2));
        weightedSum += contrib;
        return {
          category: f.category,
          key: f.key,
          label: f.label,
          rawValue: f.rawValue,
          factorScore: f.factorScore,
          rawWeight: f.rawWeight,
          weight: normalizedWeight,
          weightedContribution: contrib
        };
      });

      const overallScore = clamp(Math.round(weightedSum));
      const riskLevel = global.AppUtils.getRiskLevelFromScore(overallScore);

      const recommendations = [];
      if (overallScore <= 25) {
        recommendations.push('Low risk classification: generally eligible for standard underwriting consideration.');
        recommendations.push('Verify required supporting documents before issuing policy.');
      } else if (overallScore <= 50) {
        recommendations.push('Medium risk classification: requires additional evaluation of elevated factors.');
        recommendations.push('Confirm guideline thresholds and document completeness.');
      } else if (overallScore <= 75) {
        recommendations.push('High risk classification: detailed underwriting review and pricing loading check required.');
        recommendations.push('Consider counter-offer coverage limits or senior underwriter consultation.');
      } else {
        recommendations.push('Critical risk classification: mandatory Senior Underwriter review required.');
        recommendations.push('Evaluate decline eligibility or strict conditional terms under active guidelines.');
      }

      const topDriver = factors.slice().sort((a, b) => b.weightedContribution - a.weightedContribution)[0];
      const summary = `Weighted illustrative risk score is ${overallScore}/100 (${riskLevel}) for ${app.insuranceType}. Primary risk contributor: ${topDriver ? `${topDriver.label} (${topDriver.factorScore}/100)` : 'N/A'}.`;

      return { factors, overallScore, riskLevel, summary, recommendations };
    },

    saveAssessment(applicationId, calcResult) {
      const app = global.StorageService.getById('applications', applicationId);
      if (!app) return null;
      const user = global.AuthService.getCurrentUser();
      const nowDate = new Date().toISOString().slice(0, 10);

      // Mark previous assessments for this app as historical
      const allAssessments = global.StorageService.getCollection('riskAssessments').map((ra) => (
        ra.applicationId === applicationId ? { ...ra, isLatest: false } : ra
      ));

      const record = {
        id: global.StorageService.generateUniqueId('RA-', 'riskAssessments', 'id', 1001),
        applicationId,
        assessedBy: user ? user.fullName : 'Underwriter',
        assessmentDate: nowDate,
        insuranceType: app.insuranceType,
        factors: calcResult.factors,
        overallScore: calcResult.overallScore,
        riskLevel: calcResult.riskLevel,
        summary: calcResult.summary,
        recommendations: calcResult.recommendations,
        isLatest: true
      };

      allAssessments.unshift(record);
      global.StorageService.setCollection('riskAssessments', allAssessments);

      // Sync central application record
      const nextStatus = app.status === 'Submitted' ? 'Under Review' : app.status;
      global.StorageService.updateRecord('applications', applicationId, {
        riskScore: calcResult.overallScore,
        riskLevel: calcResult.riskLevel,
        status: nextStatus,
        seniorReviewRequired: calcResult.overallScore >= 76 || app.seniorReviewRequired,
        updatedAt: new Date().toISOString()
      });

      global.TimelineService.addEvent(
        applicationId,
        'Risk Assessment Completed',
        `Calculated risk score ${calcResult.overallScore}/100 (${calcResult.riskLevel}).`
      );

      if (calcResult.overallScore >= 51) {
        global.NotificationService.push(
          'high_risk',
          `${calcResult.riskLevel} Score Recorded`,
          `${applicationId} (${app.fullName}) scored ${calcResult.overallScore}/100 and requires detailed/senior review.`,
          applicationId
        );
      }

      return record;
    },

    render(container, params = {}) {
      const apps = global.StorageService.getCollection('applications');
      if (!apps.length) {
        container.innerHTML = `<div class="card"><div class="empty-state"><h4>No Applications Available</h4><p>Create an insurance application first to run a risk assessment.</p></div></div>`;
        return;
      }

      if (params.applicationId) this.selectedAppId = params.applicationId;
      if (!this.selectedAppId || !apps.some((a) => a.id === this.selectedAppId)) {
        this.selectedAppId = apps[0].id;
      }

      const app = apps.find((a) => a.id === this.selectedAppId);
      const calc = this.draftFactors && this.draftFactors.appId === app.id
        ? this.draftFactors.result
        : this.evaluateFactors(app);

      const history = global.StorageService
        .getCollection('riskAssessments')
        .filter((ra) => ra.applicationId === app.id);

      const compliance = global.GuidelinesModule
        ? global.GuidelinesModule.evaluateApplication(app, calc.overallScore)
        : null;

      const gaugeColor = global.AppUtils.getRiskColor(calc.riskLevel);

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Risk Assessment Engine</h2>
              <p>Product-relevant factor scoring, configurable weights &amp; assessment history</p>
            </div>
            <div class="section-actions">
              <button type="button" class="btn btn-outline" id="riskToPricingBtn">${global.UIcons.icon('pricing', 16)} Calculate Policy Pricing</button>
              <button type="button" class="btn btn-secondary" id="riskToDecisionBtn">${global.UIcons.icon('decisions', 16)} Proceed to Decision</button>
            </div>
          </div>

          <div class="notice-banner notice-warning">
            <span>${global.UIcons.icon('info', 18)}</span>
            <div>
              <strong>Educational Demonstration Disclaimer:</strong> Illustrative factor scores, configurable weights, and risk classifications (0–25 Low, 26–50 Medium, 51–75 High, 76–100 Critical) are demonstration models and not actuarially validated underwriting standards.
            </div>
          </div>

          <!-- Application Selector -->
          <div class="filter-toolbar">
            <div class="filter-field" style="flex:2 1 320px;">
              <label for="riskAppSelect">Select Application to Assess</label>
              <select id="riskAppSelect" class="form-control">
                ${apps.map((a) => `
                  <option value="${a.id}" ${a.id === app.id ? 'selected' : ''}>
                    ${a.id} — ${global.AppUtils.escapeHtml(a.fullName)} (${a.insuranceType} • Score: ${a.riskScore})
                  </option>
                `).join('')}
              </select>
            </div>
            <div class="filter-actions">
              <button type="button" class="btn btn-outline" id="riskRecalcBtn">${global.UIcons.icon('refresh', 16)} Recalculate from Profile</button>
              <button type="button" class="btn btn-primary" id="riskSaveBtn">${global.UIcons.icon('check', 16)} Save Assessment</button>
            </div>
          </div>

          <!-- Overview Gauge + Breakdown -->
          <div class="risk-overview-grid">
            <div class="card">
              <div class="card-header">
                <h3 class="card-title">Overall Risk Classification</h3>
              </div>
              <div class="card-body">
                <div class="risk-gauge-box">
                  <div class="risk-score-circle" style="--gauge-color:${gaugeColor};--gauge-pct:${calc.overallScore};">
                    <div class="risk-score-inner">
                      <div class="risk-score-number">${calc.overallScore}</div>
                      <div class="risk-score-max">out of 100</div>
                    </div>
                  </div>
                  <div class="mb-2">${global.AppUtils.getRiskBadge(calc.riskLevel)}</div>
                  <div class="progress-bar-track mb-3">
                    <div class="progress-bar-fill" style="width:${calc.overallScore}%;background:${gaugeColor};"></div>
                  </div>
                  <p style="font-size:0.84rem;color:var(--text-body);">${global.AppUtils.escapeHtml(calc.summary)}</p>
                </div>

                <div class="kv-grid mt-3" style="grid-template-columns:1fr 1fr;">
                  <div class="kv-item">
                    <div class="kv-label">Applicant</div>
                    <div class="kv-value">${global.AppUtils.escapeHtml(app.fullName)}</div>
                  </div>
                  <div class="kv-item">
                    <div class="kv-label">Product</div>
                    <div class="kv-value">${global.AppUtils.escapeHtml(app.insuranceType)}</div>
                  </div>
                  <div class="kv-item">
                    <div class="kv-label">Coverage</div>
                    <div class="kv-value">${global.AppUtils.formatCurrency(app.coverageAmount)}</div>
                  </div>
                  <div class="kv-item">
                    <div class="kv-label">Saved Score</div>
                    <div class="kv-value">${app.riskScore} / 100</div>
                  </div>
                </div>

                <div class="mt-3">
                  <h4 style="font-size:0.9rem;margin-bottom:8px;">Underwriting Recommendations</h4>
                  <ul style="padding-left:18px;font-size:0.83rem;color:var(--text-body);display:grid;gap:6px;">
                    ${calc.recommendations.map((r) => `<li>${global.AppUtils.escapeHtml(r)}</li>`).join('')}
                  </ul>
                </div>
              </div>
            </div>

            <!-- Factor Breakdown & Interactive Adjustment -->
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Product-Specific Risk Factor Breakdown</h3>
                  <p class="card-subtitle">Only factors relevant to <strong>${global.AppUtils.escapeHtml(app.insuranceType)}</strong> are evaluated. Adjust factor scores or weights to simulate updates.</p>
                </div>
              </div>
              <div class="table-wrapper">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Risk Factor</th>
                      <th>Observed Value</th>
                      <th>Factor Score (0–100)</th>
                      <th>Weight (%)</th>
                      <th>Contribution</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${calc.factors.map((f) => `
                      <tr>
                        <td><span class="badge badge-cyan">${global.AppUtils.escapeHtml(f.category)}</span></td>
                        <td class="cell-primary">${global.AppUtils.escapeHtml(f.label)}</td>
                        <td>${global.AppUtils.escapeHtml(f.rawValue)}</td>
                        <td style="min-width:130px;">
                          <input type="number" min="0" max="100" class="form-control form-control-sm" data-factor-score="${f.key}" value="${f.factorScore}" style="padding:5px 9px;" />
                        </td>
                        <td style="min-width:110px;">
                          <input type="number" min="1" max="100" class="form-control form-control-sm" data-factor-weight="${f.key}" value="${f.rawWeight}" style="padding:5px 9px;" />
                          <div class="cell-sub">Normalized: ${f.weight}%</div>
                        </td>
                        <td class="fw-700">${f.weightedContribution}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
              <div class="card-footer flex-between">
                <span class="text-muted" style="font-size:0.8rem;">0–25 Low | 26–50 Medium | 51–75 High | 76–100 Critical</span>
                <button type="button" class="btn btn-sm btn-primary" id="applyFactorOverridesBtn">Update Risk Factors &amp; Calculate</button>
              </div>
            </div>
          </div>

          <!-- Guideline Compliance Snapshot + Assessment History -->
          <div class="charts-grid-2 mt-3">
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Automated Guideline Check</h3>
                  <p class="card-subtitle">Live eligibility check against active ${global.AppUtils.escapeHtml(app.insuranceType)} rules</p>
                </div>
                ${compliance ? global.AppUtils.getStatusBadge(compliance.overallStatus === 'Compliant' ? 'Approved' : compliance.overallStatus === 'Non-Compliant' ? 'Declined' : 'Pending') : ''}
              </div>
              <div class="card-body">
                ${compliance ? global.GuidelinesModule.renderEvaluationHtml(compliance) : '<p class="text-muted">Guidelines module unavailable.</p>'}
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Risk Assessment History (${app.id})</h3>
                  <p class="card-subtitle">Previous saved risk scoring evaluations</p>
                </div>
              </div>
              <div class="table-wrapper">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Date</th>
                      <th>Score</th>
                      <th>Classification</th>
                      <th>Assessed By</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${history.length ? history.map((h) => `
                      <tr>
                        <td class="font-mono fw-600">${global.AppUtils.escapeHtml(h.id)}</td>
                        <td>${global.AppUtils.formatDate(h.assessmentDate)}</td>
                        <td class="fw-700">${h.overallScore} / 100</td>
                        <td>${global.AppUtils.getRiskBadge(h.riskLevel)}</td>
                        <td>${global.AppUtils.escapeHtml(h.assessedBy)}</td>
                      </tr>
                    `).join('') : `<tr><td colspan="5" style="text-align:center;padding:20px;">No assessment history saved yet.</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('riskAppSelect').addEventListener('change', (e) => {
        this.selectedAppId = e.target.value;
        this.draftFactors = null;
        this.render(container);
      });

      document.getElementById('riskRecalcBtn').addEventListener('click', () => {
        this.draftFactors = { appId: app.id, result: this.evaluateFactors(app) };
        global.AppUtils.showToast('Score Recalculated', `Recalculated from applicant profile: ${this.draftFactors.result.overallScore}/100.`, 'info');
        this.render(container);
      });

      document.getElementById('applyFactorOverridesBtn').addEventListener('click', () => {
        const overrides = {};
        calc.factors.forEach((f) => {
          const sEl = container.querySelector(`[data-factor-score="${f.key}"]`);
          const wEl = container.querySelector(`[data-factor-weight="${f.key}"]`);
          overrides[f.key] = {
            factorScore: sEl ? Number(sEl.value) : f.factorScore,
            rawWeight: wEl ? Number(wEl.value) : f.rawWeight
          };
        });
        const nextResult = this.evaluateFactors(app, null, overrides);
        this.draftFactors = { appId: app.id, result: nextResult };
        global.AppUtils.showToast('Factors Updated', `Updated score: ${nextResult.overallScore}/100 (${nextResult.riskLevel}). Click Save Assessment to persist.`, 'info');
        this.render(container);
      });

      document.getElementById('riskSaveBtn').addEventListener('click', () => {
        const overrides = {};
        calc.factors.forEach((f) => {
          const sEl = container.querySelector(`[data-factor-score="${f.key}"]`);
          const wEl = container.querySelector(`[data-factor-weight="${f.key}"]`);
          overrides[f.key] = {
            factorScore: sEl ? Number(sEl.value) : f.factorScore,
            rawWeight: wEl ? Number(wEl.value) : f.rawWeight
          };
        });
        const finalCalc = this.evaluateFactors(app, null, overrides);
        this.saveAssessment(app.id, finalCalc);
        this.draftFactors = null;
        global.AppUtils.showToast('Assessment Saved', `Saved ${finalCalc.overallScore}/100 (${finalCalc.riskLevel}) for ${app.id}.`, 'success');
        this.render(container);
      });

      document.getElementById('riskToPricingBtn').addEventListener('click', () => {
        global.AppRouter.navigate('pricing', { applicationId: app.id });
      });
      document.getElementById('riskToDecisionBtn').addEventListener('click', () => {
        global.AppRouter.navigate('decisions', { applicationId: app.id });
      });
    }
  };

  global.RiskAssessmentModule = RiskAssessmentModule;
})(window);
