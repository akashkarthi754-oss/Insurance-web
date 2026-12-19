/* ==========================================================================
   UnderwritePro - Reports & Analytics Module (CSV, PDF, Print Exports)
   ========================================================================== */

(function (global) {
  'use strict';

  const REPORT_TYPES = [
    { id: 'application_summary', name: 'Application Summary Report' },
    { id: 'risk_analysis', name: 'Risk Analysis Report' },
    { id: 'underwriting_decision', name: 'Underwriting Decision Report' },
    { id: 'policy_issuance', name: 'Policy Issuance Report' },
    { id: 'application_processing', name: 'Application Processing Report' },
    { id: 'underwriter_performance', name: 'Underwriter Performance Report' }
  ];

  const ReportsModule = {
    selectedReport: 'application_summary',
    filters: {
      startDate: '',
      endDate: '',
      insuranceType: '',
      status: '',
      riskLevel: '',
      underwriter: ''
    },

    filterApps(apps) {
      return apps.filter((a) => {
        const matchStart = !this.filters.startDate || a.applicationDate >= this.filters.startDate;
        const matchEnd = !this.filters.endDate || a.applicationDate <= this.filters.endDate;
        const matchType = !this.filters.insuranceType || a.insuranceType === this.filters.insuranceType;
        const matchStatus = !this.filters.status || a.status === this.filters.status;
        const matchRisk = !this.filters.riskLevel || a.riskLevel === this.filters.riskLevel;
        const matchUw = !this.filters.underwriter || a.assignedUnderwriter === this.filters.underwriter;
        return matchStart && matchEnd && matchType && matchStatus && matchRisk && matchUw;
      });
    },

    buildReportDataset(filteredApps, allPolicies, allDecisions) {
      const appIds = new Set(filteredApps.map((a) => a.id));
      const filteredPolicies = allPolicies.filter((p) => {
        const matchApp = appIds.has(p.applicationId);
        const matchStart = !this.filters.startDate || p.issuanceDate >= this.filters.startDate;
        const matchEnd = !this.filters.endDate || p.issuanceDate <= this.filters.endDate;
        return matchApp && matchStart && matchEnd;
      });
      const filteredDecisions = allDecisions.filter((d) => appIds.has(d.applicationId));

      const total = filteredApps.length;
      const approved = filteredApps.filter((a) => a.status === 'Approved').length;
      const declined = filteredApps.filter((a) => a.status === 'Declined').length;
      const pending = filteredApps.filter((a) => ['Pending', 'Under Review', 'Submitted', 'More Info Required'].includes(a.status)).length;
      const decided = approved + declined;
      const approvalRate = decided > 0 ? Math.round((approved / decided) * 100) : 0;
      const declineRate = decided > 0 ? Math.round((declined / decided) * 100) : 0;
      const avgRiskScore = total > 0 ? Math.round(filteredApps.reduce((s, a) => s + (Number(a.riskScore) || 0), 0) / total) : 0;

      const procDaysList = filteredApps
        .filter((a) => a.decisionDate && a.applicationDate)
        .map((a) => Math.max(0.5, (new Date(a.decisionDate) - new Date(a.applicationDate)) / 86400000));
      const avgProcessingDays = procDaysList.length
        ? (procDaysList.reduce((s, d) => s + d, 0) / procDaysList.length).toFixed(1)
        : 'N/A';

      const riskCounts = {
        'Low Risk': filteredApps.filter((a) => a.riskLevel === 'Low Risk').length,
        'Medium Risk': filteredApps.filter((a) => a.riskLevel === 'Medium Risk').length,
        'High Risk': filteredApps.filter((a) => a.riskLevel === 'High Risk').length,
        'Critical Risk': filteredApps.filter((a) => a.riskLevel === 'Critical Risk').length
      };

      const summary = {
        total, approved, declined, pending, approvalRate, declineRate,
        policyCount: filteredPolicies.length, avgRiskScore, avgProcessingDays, riskCounts
      };

      let headers = [];
      let rows = [];

      if (this.selectedReport === 'application_summary') {
        headers = ['Application ID', 'Applicant Name', 'Insurance Type', 'Coverage ($)', 'Date', 'Risk Score', 'Risk Level', 'Status', 'Underwriter'];
        rows = filteredApps.map((a) => [a.id, a.fullName, a.insuranceType, a.coverageAmount, a.applicationDate, a.riskScore, a.riskLevel, a.status, a.assignedUnderwriter]);
      } else if (this.selectedReport === 'risk_analysis') {
        headers = ['Application ID', 'Applicant', 'Insurance Type', 'Age', 'Annual Income ($)', 'Coverage ($)', 'Claims History', 'Risk Score', 'Risk Level'];
        rows = filteredApps.map((a) => [a.id, a.fullName, a.insuranceType, a.age, a.annualIncome, a.coverageAmount, a.previousClaimsHistory, a.riskScore, a.riskLevel]);
      } else if (this.selectedReport === 'underwriting_decision') {
        headers = ['Decision ID', 'Application ID', 'Applicant', 'Decision', 'Status Transition', 'Underwriter', 'Decision Date', 'Reason'];
        rows = filteredDecisions.map((d) => {
          const app = filteredApps.find((a) => a.id === d.applicationId);
          return [d.id, d.applicationId, app ? app.fullName : 'N/A', d.decisionType, `${d.previousStatus} -> ${d.newStatus}`, d.underwriterName, d.decisionDate, d.reason];
        });
      } else if (this.selectedReport === 'policy_issuance') {
        headers = ['Policy Number', 'Application ID', 'Policyholder', 'Insurance Type', 'Coverage ($)', 'Annual Premium ($)', 'Start Date', 'End Date', 'Status'];
        rows = filteredPolicies.map((p) => [p.policyNumber, p.applicationId, p.policyholderName, p.insuranceType, p.coverageAmount, p.premiumAmount, p.startDate, p.endDate, p.status]);
      } else if (this.selectedReport === 'application_processing') {
        headers = ['Application ID', 'Applicant', 'Submitted Date', 'Decision Date', 'Turnaround (Days)', 'Current Status', 'Senior Review'];
        rows = filteredApps.map((a) => {
          const days = a.decisionDate
            ? Math.max(0.5, (new Date(a.decisionDate) - new Date(a.applicationDate)) / 86400000).toFixed(1)
            : 'In Progress';
          return [a.id, a.fullName, a.applicationDate, a.decisionDate || 'Pending', days, a.status, a.seniorReviewRequired ? 'Yes' : 'No'];
        });
      } else if (this.selectedReport === 'underwriter_performance') {
        headers = ['Underwriter', 'Total Assigned', 'Approved', 'Declined', 'In Pipeline', 'Approval Rate (%)', 'Avg Risk Score'];
        const uwNames = Array.from(new Set(filteredApps.map((a) => a.assignedUnderwriter).filter(Boolean)));
        rows = uwNames.map((uw) => {
          const mine = filteredApps.filter((a) => a.assignedUnderwriter === uw);
          const appCnt = mine.filter((a) => a.status === 'Approved').length;
          const decCnt = mine.filter((a) => a.status === 'Declined').length;
          const pipCnt = mine.length - appCnt - decCnt;
          const rate = (appCnt + decCnt) > 0 ? Math.round((appCnt / (appCnt + decCnt)) * 100) : 0;
          const avgS = mine.length ? Math.round(mine.reduce((s, a) => s + (Number(a.riskScore) || 0), 0) / mine.length) : 0;
          return [uw, mine.length, appCnt, decCnt, pipCnt, `${rate}%`, avgS];
        });
      }

      return { summary, headers, rows, filteredPolicies, filteredDecisions };
    },

    render(container) {
      const apps = global.StorageService.getCollection('applications');
      const policies = global.StorageService.getCollection('policies');
      const decisions = global.StorageService.getCollection('decisions');
      const underwriters = Array.from(new Set([
        ...global.AppUtils.getUnderwriterNames(),
        ...apps.map((a) => a.assignedUnderwriter).filter(Boolean)
      ]));

      const filteredApps = this.filterApps(apps);
      const { summary, headers, rows } = this.buildReportDataset(filteredApps, policies, decisions);
      const reportMeta = REPORT_TYPES.find((r) => r.id === this.selectedReport) || REPORT_TYPES[0];

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Reports &amp; Analytics</h2>
              <p>Generate, filter, visualize, print &amp; export underwriting reports from live data</p>
            </div>
            <div class="section-actions no-print">
              <button type="button" class="btn btn-outline" id="repExportCsvBtn">${global.UIcons.icon('download', 15)} Export CSV</button>
              <button type="button" class="btn btn-primary" id="repExportPdfBtn">${global.UIcons.icon('download', 15)} Export PDF</button>
              <button type="button" class="btn btn-secondary" id="repPrintBtn">${global.UIcons.icon('printer', 15)} Print Report</button>
            </div>
          </div>

          <!-- Report Selector & Filters -->
          <div class="filter-toolbar no-print">
            <div class="filter-field" style="flex:1.5 1 240px;">
              <label for="repTypeSelect">Report Type</label>
              <select id="repTypeSelect" class="form-control">
                ${REPORT_TYPES.map((r) => `<option value="${r.id}" ${this.selectedReport === r.id ? 'selected' : ''}>${r.name}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="repStartDate">Start Date</label>
              <input type="date" id="repStartDate" class="form-control" value="${this.filters.startDate}" />
            </div>
            <div class="filter-field">
              <label for="repEndDate">End Date</label>
              <input type="date" id="repEndDate" class="form-control" value="${this.filters.endDate}" />
            </div>
            <div class="filter-field">
              <label for="repInsType">Insurance Type</label>
              <select id="repInsType" class="form-control">
                <option value="">All Types</option>
                ${['Life Insurance', 'Health Insurance', 'Vehicle Insurance', 'Property Insurance', 'Travel Insurance'].map((t) => `
                  <option value="${t}" ${this.filters.insuranceType === t ? 'selected' : ''}>${t}</option>
                `).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="repStatus">Status</label>
              <select id="repStatus" class="form-control">
                <option value="">All Statuses</option>
                ${['Submitted', 'Under Review', 'Pending', 'Approved', 'Declined', 'More Info Required'].map((s) => `
                  <option value="${s}" ${this.filters.status === s ? 'selected' : ''}>${s}</option>
                `).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="repRisk">Risk Level</label>
              <select id="repRisk" class="form-control">
                <option value="">All Risk Levels</option>
                ${['Low Risk', 'Medium Risk', 'High Risk', 'Critical Risk'].map((r) => `
                  <option value="${r}" ${this.filters.riskLevel === r ? 'selected' : ''}>${r}</option>
                `).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="repUw">Underwriter</label>
              <select id="repUw" class="form-control">
                <option value="">All Underwriters</option>
                ${underwriters.map((u) => `<option value="${u}" ${this.filters.underwriter === u ? 'selected' : ''}>${global.AppUtils.escapeHtml(u)}</option>`).join('')}
              </select>
            </div>
            <div class="filter-actions">
              <button type="button" class="btn btn-secondary" id="repClearBtn">Reset</button>
            </div>
          </div>

          <!-- Summary Metrics Strip -->
          <section class="metrics-strip">
            <div class="metric-box"><div class="metric-box-label">Total Applications</div><div class="metric-box-value">${summary.total}</div></div>
            <div class="metric-box"><div class="metric-box-label">Approved / Rate</div><div class="metric-box-value text-success">${summary.approved} (${summary.approvalRate}%)</div></div>
            <div class="metric-box"><div class="metric-box-label">Declined / Rate</div><div class="metric-box-value text-danger">${summary.declined} (${summary.declineRate}%)</div></div>
            <div class="metric-box"><div class="metric-box-label">In Pipeline / Pending</div><div class="metric-box-value text-warning">${summary.pending}</div></div>
            <div class="metric-box"><div class="metric-box-label">Avg Risk Score</div><div class="metric-box-value text-cyan">${summary.avgRiskScore}/100</div></div>
            <div class="metric-box"><div class="metric-box-label">Policies / Avg Days</div><div class="metric-box-value">${summary.policyCount} / ${summary.avgProcessingDays}d</div></div>
          </section>

          <!-- Report Visualizations -->
          <section class="charts-grid-2 mb-3">
            <div class="card chart-card">
              <div class="card-header">
                <h3 class="card-title">Filtered Risk Distribution</h3>
              </div>
              <div class="card-body">
                <div class="chart-wrap"><canvas id="repRiskChart"></canvas></div>
              </div>
            </div>
            <div class="card chart-card">
              <div class="card-header">
                <h3 class="card-title">Applications by Insurance Product</h3>
              </div>
              <div class="card-body">
                <div class="chart-wrap"><canvas id="repTypeChart"></canvas></div>
              </div>
            </div>
          </section>

          <!-- Report Table Preview -->
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">${global.AppUtils.escapeHtml(reportMeta.name)}</h3>
                <p class="card-subtitle">Showing ${rows.length} record(s) matching current filters</p>
              </div>
            </div>
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>${headers.map((h) => `<th>${global.AppUtils.escapeHtml(h)}</th>`).join('')}</tr>
                </thead>
                <tbody>
                  ${rows.length ? rows.map((r) => `
                    <tr>${r.map((cell, i) => `<td class="${i === 0 ? 'font-mono fw-600' : ''}">${global.AppUtils.escapeHtml(cell)}</td>`).join('')}</tr>
                  `).join('') : `<tr><td colspan="${headers.length}" style="text-align:center;padding:28px;">No records match the selected filters.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      // Bind Filters
      const bind = (id, key) => {
        document.getElementById(id).addEventListener('change', (e) => {
          this.filters[key] = e.target.value;
          this.render(container);
        });
      };
      document.getElementById('repTypeSelect').addEventListener('change', (e) => {
        this.selectedReport = e.target.value;
        this.render(container);
      });
      bind('repStartDate', 'startDate');
      bind('repEndDate', 'endDate');
      bind('repInsType', 'insuranceType');
      bind('repStatus', 'status');
      bind('repRisk', 'riskLevel');
      bind('repUw', 'underwriter');

      document.getElementById('repClearBtn').addEventListener('click', () => {
        this.filters = { startDate: '', endDate: '', insuranceType: '', status: '', riskLevel: '', underwriter: '' };
        this.render(container);
      });

      // Exports
      document.getElementById('repExportCsvBtn').addEventListener('click', () => {
        global.AppUtils.downloadCsv(`UnderwritePro_${this.selectedReport}_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
        global.AppUtils.showToast('CSV Exported', `${reportMeta.name} downloaded as CSV.`, 'success');
      });

      document.getElementById('repExportPdfBtn').addEventListener('click', () => {
        global.PdfExporter.downloadDocument({
          fileName: `UnderwritePro_${this.selectedReport}_${new Date().toISOString().slice(0, 10)}.pdf`,
          title: `UnderwritePro – ${reportMeta.name}`,
          subtitle: `Generated ${new Date().toLocaleDateString()} | Records: ${rows.length}`,
          sections: [
            {
              heading: 'Executive Metrics Summary',
              lines: [
                `Total Applications: ${summary.total} | Approved: ${summary.approved} (${summary.approvalRate}%) | Declined: ${summary.declined} (${summary.declineRate}%)`,
                `In Pipeline / Pending: ${summary.pending} | Policies Issued: ${summary.policyCount}`,
                `Average Risk Score: ${summary.avgRiskScore}/100 | Avg Turnaround: ${summary.avgProcessingDays} days`,
                `Risk Distribution -> Low: ${summary.riskCounts['Low Risk']}, Medium: ${summary.riskCounts['Medium Risk']}, High: ${summary.riskCounts['High Risk']}, Critical: ${summary.riskCounts['Critical Risk']}`
              ]
            },
            {
              heading: 'Detailed Report Rows',
              lines: rows.length
                ? rows.map((r) => headers.map((h, i) => `${h}: ${r[i]}`).join(' | '))
                : ['No records matched active filters.']
            }
          ]
        });
        global.AppUtils.showToast('PDF Exported', `${reportMeta.name} downloaded as PDF.`, 'success');
      });

      document.getElementById('repPrintBtn').addEventListener('click', () => global.print());

      // Charts
      global.ChartHelper.render('repRiskChart', {
        type: 'doughnut',
        data: {
          labels: ['Low Risk', 'Medium Risk', 'High Risk', 'Critical Risk'],
          datasets: [{
            data: [
              summary.riskCounts['Low Risk'],
              summary.riskCounts['Medium Risk'],
              summary.riskCounts['High Risk'],
              summary.riskCounts['Critical Risk']
            ],
            backgroundColor: ['#16A34A', '#EAB308', '#F97316', '#DC2626']
          }]
        },
        options: { cutout: '60%' }
      });

      const types = ['Life Insurance', 'Health Insurance', 'Vehicle Insurance', 'Property Insurance', 'Travel Insurance'];
      global.ChartHelper.render('repTypeChart', {
        type: 'bar',
        data: {
          labels: types.map((t) => t.replace(' Insurance', '')),
          datasets: [{
            label: 'Applications',
            data: types.map((t) => filteredApps.filter((a) => a.insuranceType === t).length),
            backgroundColor: '#0891B2',
            borderRadius: 5
          }]
        }
      });
    }
  };

  global.ReportsModule = ReportsModule;
})(window);
