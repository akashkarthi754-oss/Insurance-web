/* ==========================================================================
   UnderwritePro - Dynamic Underwriting Dashboard Module
   All KPIs, analytics charts, recent tables & metrics calculated live from shared data
   ========================================================================== */

(function (global) {
  'use strict';

  function computeMetrics(applications, policies, decisions) {
    const total = applications.length;
    const countByStatus = (status) => applications.filter((a) => a.status === status).length;

    const submitted = countByStatus('Submitted');
    const underReview = countByStatus('Under Review');
    const pending = countByStatus('Pending');
    const approved = countByStatus('Approved');
    const declined = countByStatus('Declined');
    const moreInfo = countByStatus('More Info Required');
    const policiesIssued = policies.length;

    const decidedCount = approved + declined;
    const approvalRate = decidedCount > 0 ? Math.round((approved / decidedCount) * 100) : 0;
    const declineRate = decidedCount > 0 ? Math.round((declined / decidedCount) * 100) : 0;

    const avgRiskScore = total > 0
      ? Math.round(applications.reduce((sum, a) => sum + (Number(a.riskScore) || 0), 0) / total)
      : 0;

    // Average application processing time (in days) for decided applications
    const processingDays = applications
      .filter((a) => a.decisionDate && a.applicationDate)
      .map((a) => {
        const diff = (new Date(a.decisionDate) - new Date(a.applicationDate)) / (1000 * 60 * 60 * 24);
        return Math.max(0.5, diff);
      });
    const avgProcessingDays = processingDays.length
      ? (processingDays.reduce((s, d) => s + d, 0) / processingDays.length).toFixed(1)
      : '0.0';

    const pct = (val) => (total > 0 ? `${Math.round((val / total) * 100)}% of total` : '0%');

    // Risk distribution
    const riskDist = {
      'Low Risk': applications.filter((a) => a.riskLevel === 'Low Risk').length,
      'Medium Risk': applications.filter((a) => a.riskLevel === 'Medium Risk').length,
      'High Risk': applications.filter((a) => a.riskLevel === 'High Risk').length,
      'Critical Risk': applications.filter((a) => a.riskLevel === 'Critical Risk').length
    };

    // Monthly Aggregation (last 6 active months in dataset)
    const monthSet = new Set();
    applications.forEach((a) => {
      if (a.applicationDate) monthSet.add(a.applicationDate.slice(0, 7));
    });
    policies.forEach((p) => {
      if (p.issuanceDate) monthSet.add(p.issuanceDate.slice(0, 7));
    });
    const months = Array.from(monthSet).sort().slice(-6);
    const monthLabels = months.map((ym) => {
      const [y, m] = ym.split('-');
      const d = new Date(Number(y), Number(m) - 1, 1);
      return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    });

    const receivedMonthly = months.map((ym) => applications.filter((a) => (a.applicationDate || '').startsWith(ym)).length);
    const approvedMonthly = months.map((ym) => applications.filter((a) => a.status === 'Approved' && (a.decisionDate || a.applicationDate || '').startsWith(ym)).length);
    const declinedMonthly = months.map((ym) => applications.filter((a) => a.status === 'Declined' && (a.decisionDate || a.applicationDate || '').startsWith(ym)).length);
    const policyMonthly = months.map((ym) => policies.filter((p) => (p.issuanceDate || '').startsWith(ym)).length);

    return {
      total, submitted, underReview, pending, approved, declined, moreInfo, policiesIssued,
      approvalRate, declineRate, avgRiskScore, avgProcessingDays, pct,
      riskDist, months, monthLabels,
      receivedMonthly, approvedMonthly, declinedMonthly, policyMonthly,
      recentApplications: applications
        .slice()
        .sort((a, b) => new Date(b.applicationDate) - new Date(a.applicationDate))
        .slice(0, 6),
      recentDecisions: decisions
        .slice()
        .sort((a, b) => new Date(b.decisionDate || b.createdAt) - new Date(a.decisionDate || a.createdAt))
        .slice(0, 6)
    };
  }

  const DashboardModule = {
    render(container) {
      const apps = global.StorageService.getCollection('applications');
      const policies = global.StorageService.getCollection('policies');
      const decisions = global.StorageService.getCollection('decisions');
      const user = global.AuthService.getCurrentUser();
      const m = computeMetrics(apps, policies, decisions);

      const statCards = [
        { label: 'Total Applications', value: m.total, desc: 'All active & archived intakes', trend: 'Live portfolio', accent: '#0891B2', bg: 'var(--light-cyan-soft)', icon: 'applications', nav: 'applications' },
        { label: 'Submitted Applications', value: m.submitted, desc: 'Awaiting initial triage', trend: m.pct(m.submitted), accent: '#0284C7', bg: 'rgba(2, 132, 199, 0.12)', icon: 'upload', nav: 'applications' },
        { label: 'Under Review', value: m.underReview, desc: 'Active underwriter evaluation', trend: m.pct(m.underReview), accent: '#0891B2', bg: 'var(--info-bg)', icon: 'risk', nav: 'applications' },
        { label: 'Pending Applications', value: m.pending, desc: 'Awaiting final sign-off / offer', trend: m.pct(m.pending), accent: '#EAB308', bg: 'var(--warning-bg)', icon: 'clock', nav: 'decisions' },
        { label: 'Approved Applications', value: m.approved, desc: 'Cleared for policy issuance', trend: `${m.approvalRate}% approval rate`, accent: '#16A34A', bg: 'var(--success-bg)', icon: 'check', nav: 'decisions' },
        { label: 'Declined Applications', value: m.declined, desc: 'Did not meet eligibility rules', trend: `${m.declineRate}% decline rate`, accent: '#DC2626', bg: 'var(--critical-bg)', icon: 'alert', nav: 'decisions' },
        { label: 'More Info Required', value: m.moreInfo, desc: 'Pending applicant follow-up', trend: m.pct(m.moreInfo), accent: '#F97316', bg: 'var(--high-risk-bg)', icon: 'documents', nav: 'documents' },
        { label: 'Total Policies Issued', value: m.policiesIssued, desc: 'Generated policy certificates', trend: `${m.approved > 0 ? Math.min(100, Math.round((m.policiesIssued / m.approved) * 100)) : 0}% conversion`, accent: '#0F172A', bg: 'var(--bg-subtle)', icon: 'policies', nav: 'policies' }
      ];

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Welcome back, ${global.AppUtils.escapeHtml(user ? user.fullName : 'Underwriter')}</h2>
              <p>${global.AppUtils.escapeHtml(user ? `${user.role} • ${user.department} (${user.employeeId})` : 'Underwriting Desk')} — Live operational snapshot</p>
            </div>
            <div class="section-actions">
              <button type="button" class="btn btn-outline" id="dashGoRiskBtn">${global.UIcons.icon('risk', 16)} Run Risk Assessment</button>
              <button type="button" class="btn btn-primary" id="dashNewAppBtn">${global.UIcons.icon('plus', 16)} New Application</button>
            </div>
          </div>

          <!-- A. 8 Statistics Cards -->
          <section class="stats-grid" aria-label="Key Underwriting Statistics">
            ${statCards.map((c) => `
              <article class="stat-card" style="--stat-accent:${c.accent};--stat-bg:${c.bg};cursor:pointer;" data-dash-nav="${c.nav}">
                <div class="stat-card-top">
                  <div>
                    <div class="stat-label">${c.label}</div>
                    <div class="stat-value">${c.value}</div>
                  </div>
                  <div class="stat-icon">${global.UIcons.icon(c.icon, 20)}</div>
                </div>
                <div class="stat-card-bottom">
                  <span>${c.desc}</span>
                  <span class="stat-trend">${c.trend}</span>
                </div>
              </article>
            `).join('')}
          </section>

          <!-- F. Performance Metrics Strip -->
          <section class="metrics-strip" aria-label="Performance Metrics">
            <div class="metric-box">
              <div class="metric-box-label">Avg Processing Time</div>
              <div class="metric-box-value">${m.avgProcessingDays} days</div>
            </div>
            <div class="metric-box">
              <div class="metric-box-label">Approval Rate</div>
              <div class="metric-box-value text-success">${m.approvalRate}%</div>
            </div>
            <div class="metric-box">
              <div class="metric-box-label">Decline Rate</div>
              <div class="metric-box-value text-danger">${m.declineRate}%</div>
            </div>
            <div class="metric-box">
              <div class="metric-box-label">Pending Count</div>
              <div class="metric-box-value text-warning">${m.pending}</div>
            </div>
            <div class="metric-box">
              <div class="metric-box-label">Average Risk Score</div>
              <div class="metric-box-value text-cyan">${m.avgRiskScore} / 100</div>
            </div>
            <div class="metric-box">
              <div class="metric-box-label">Policies Issued</div>
              <div class="metric-box-value">${m.policiesIssued}</div>
            </div>
          </section>

          <!-- B & C. Risk Analysis + Application Analytics Charts -->
          <section class="charts-grid-2">
            <div class="card chart-card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Risk Distribution Analysis</h3>
                  <p class="card-subtitle">Portfolio breakdown across Low, Medium, High &amp; Critical tiers</p>
                </div>
                <span class="badge badge-cyan">${m.total} Cases</span>
              </div>
              <div class="card-body">
                <div class="chart-wrap"><canvas id="dashRiskDoughnutChart"></canvas></div>
              </div>
            </div>

            <div class="card chart-card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Applications Received Over Time</h3>
                  <p class="card-subtitle">Monthly application intake volume</p>
                </div>
              </div>
              <div class="card-body">
                <div class="chart-wrap"><canvas id="dashReceivedLineChart"></canvas></div>
              </div>
            </div>
          </section>

          <section class="charts-grid-3">
            <div class="card chart-card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Approved vs Declined</h3>
                  <p class="card-subtitle">Monthly underwriting decision outcomes</p>
                </div>
              </div>
              <div class="card-body">
                <div class="chart-wrap"><canvas id="dashApprovedDeclinedChart"></canvas></div>
              </div>
            </div>

            <div class="card chart-card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Application Status Breakdown</h3>
                  <p class="card-subtitle">Current pipeline counts by status</p>
                </div>
              </div>
              <div class="card-body">
                <div class="chart-wrap"><canvas id="dashStatusBarChart"></canvas></div>
              </div>
            </div>

            <div class="card chart-card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Policy Issuance Trends</h3>
                  <p class="card-subtitle">Issued policies per month</p>
                </div>
              </div>
              <div class="card-body">
                <div class="chart-wrap"><canvas id="dashPolicyTrendChart"></canvas></div>
              </div>
            </div>
          </section>

          <!-- D & E. Recent Applications + Recent Decisions -->
          <section class="dashboard-tables-grid">
            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Recent Applications</h3>
                  <p class="card-subtitle">Latest submissions and active underwriting files</p>
                </div>
                <button type="button" class="btn btn-sm btn-outline" id="dashViewAllAppsBtn">View All</button>
              </div>
              <div class="table-wrapper">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>App ID</th>
                      <th>Applicant</th>
                      <th>Type</th>
                      <th>Risk Score</th>
                      <th>Risk Level</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${m.recentApplications.length ? m.recentApplications.map((app) => `
                      <tr>
                        <td class="font-mono fw-600">${global.AppUtils.escapeHtml(app.id)}</td>
                        <td class="cell-primary">${global.AppUtils.escapeHtml(app.fullName)}</td>
                        <td>${global.AppUtils.escapeHtml(app.insuranceType)}</td>
                        <td class="fw-700">${app.riskScore ?? '—'}</td>
                        <td>${global.AppUtils.getRiskBadge(app.riskLevel)}</td>
                        <td>${global.AppUtils.formatDate(app.applicationDate)}</td>
                        <td>${global.AppUtils.getStatusBadge(app.status)}</td>
                        <td>
                          <button type="button" class="btn btn-sm btn-secondary" data-view-app="${app.id}">View Details</button>
                        </td>
                      </tr>
                    `).join('') : `<tr><td colspan="8" style="text-align:center;padding:24px;">No applications found.</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <h3 class="card-title">Recent Underwriting Decisions</h3>
                  <p class="card-subtitle">Latest formal underwriting actions</p>
                </div>
                <button type="button" class="btn btn-sm btn-outline" id="dashViewDecisionsBtn">Manage</button>
              </div>
              <div class="table-wrapper">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>App ID</th>
                      <th>Applicant</th>
                      <th>Decision</th>
                      <th>Underwriter</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${m.recentDecisions.length ? m.recentDecisions.map((dec) => {
                      const app = apps.find((a) => a.id === dec.applicationId);
                      const decBadge = dec.decisionType === 'Approve' ? 'badge-approved'
                        : dec.decisionType === 'Decline' ? 'badge-declined'
                        : dec.decisionType === 'Request More Info' ? 'badge-more-info'
                        : dec.decisionType === 'Refer to Senior' ? 'badge-under-review'
                        : 'badge-pending';
                      return `
                        <tr>
                          <td class="font-mono fw-600">${global.AppUtils.escapeHtml(dec.applicationId)}</td>
                          <td class="cell-primary">${global.AppUtils.escapeHtml(app ? app.fullName : 'Deleted Applicant')}</td>
                          <td><span class="badge ${decBadge}">${global.AppUtils.escapeHtml(dec.decisionType)}</span></td>
                          <td>${global.AppUtils.escapeHtml(dec.underwriterName)}</td>
                          <td>${global.AppUtils.formatDate(dec.decisionDate)}</td>
                        </tr>
                      `;
                    }).join('') : `<tr><td colspan="5" style="text-align:center;padding:24px;">No decisions recorded yet.</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      `;

      // Bind interactions
      container.querySelectorAll('[data-dash-nav]').forEach((card) => {
        card.addEventListener('click', () => global.AppRouter.navigate(card.getAttribute('data-dash-nav')));
      });
      document.getElementById('dashNewAppBtn')?.addEventListener('click', () => {
        global.AppRouter.navigate('applications', { openCreate: true });
      });
      document.getElementById('dashGoRiskBtn')?.addEventListener('click', () => {
        global.AppRouter.navigate('risk-assessment');
      });
      document.getElementById('dashViewAllAppsBtn')?.addEventListener('click', () => {
        global.AppRouter.navigate('applications');
      });
      document.getElementById('dashViewDecisionsBtn')?.addEventListener('click', () => {
        global.AppRouter.navigate('decisions');
      });
      container.querySelectorAll('[data-view-app]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-view-app');
          global.AppRouter.navigate('applications', { openDetailsId: id });
        });
      });

      this.renderCharts(m);
    },

    renderCharts(m) {
      global.ChartHelper.render('dashRiskDoughnutChart', {
        type: 'doughnut',
        data: {
          labels: ['Low Risk (0–25)', 'Medium Risk (26–50)', 'High Risk (51–75)', 'Critical Risk (76–100)'],
          datasets: [{
            data: [
              m.riskDist['Low Risk'],
              m.riskDist['Medium Risk'],
              m.riskDist['High Risk'],
              m.riskDist['Critical Risk']
            ],
            backgroundColor: ['#16A34A', '#EAB308', '#F97316', '#DC2626'],
            borderWidth: 2
          }]
        },
        options: { cutout: '62%' }
      });

      global.ChartHelper.render('dashReceivedLineChart', {
        type: 'line',
        data: {
          labels: m.monthLabels,
          datasets: [{
            label: 'Applications Received',
            data: m.receivedMonthly,
            borderColor: '#0891B2',
            backgroundColor: 'rgba(8, 145, 178, 0.14)',
            fill: true,
            tension: 0.35
          }]
        }
      });

      global.ChartHelper.render('dashApprovedDeclinedChart', {
        type: 'bar',
        data: {
          labels: m.monthLabels,
          datasets: [
            { label: 'Approved', data: m.approvedMonthly, backgroundColor: '#16A34A', borderRadius: 4 },
            { label: 'Declined', data: m.declinedMonthly, backgroundColor: '#DC2626', borderRadius: 4 }
          ]
        }
      });

      global.ChartHelper.render('dashStatusBarChart', {
        type: 'bar',
        data: {
          labels: ['Submitted', 'Review', 'Pending', 'Approved', 'Declined', 'More Info'],
          datasets: [{
            label: 'Applications',
            data: [m.submitted, m.underReview, m.pending, m.approved, m.declined, m.moreInfo],
            backgroundColor: ['#0284C7', '#0891B2', '#EAB308', '#16A34A', '#DC2626', '#F97316'],
            borderRadius: 5
          }]
        }
      });

      global.ChartHelper.render('dashPolicyTrendChart', {
        type: 'line',
        data: {
          labels: m.monthLabels,
          datasets: [{
            label: 'Policies Issued',
            data: m.policyMonthly,
            borderColor: '#16A34A',
            backgroundColor: 'rgba(22, 163, 74, 0.14)',
            fill: true,
            tension: 0.3
          }]
        }
      });
    }
  };

  global.DashboardModule = DashboardModule;
})(window);
