/* ==========================================================================
   UnderwritePro - Document Management Module (Browser File API Demo)
   ========================================================================== */

(function (global) {
  'use strict';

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

  const DOC_STATUSES = [
    'Uploaded',
    'Pending Review',
    'Verified',
    'Rejected',
    'Additional Document Required'
  ];

  const MAX_INLINE_FILE_BYTES = 700 * 1024; // ~700 KB guard to protect 5MB localStorage limit

  const DocumentsModule = {
    filters: { search: '', category: '', status: '', applicationId: '' },

    render(container, params = {}) {
      if (params.applicationId !== undefined) {
        this.filters.applicationId = params.applicationId;
      }

      const docs = global.StorageService.getCollection('documents');
      const apps = global.StorageService.getCollection('applications');
      const storageInfo = global.StorageService.getStorageUsageInfo();

      const filtered = docs.filter((d) => {
        const q = this.filters.search.toLowerCase();
        const matchSearch = !q ||
          d.fileName.toLowerCase().includes(q) ||
          d.applicationId.toLowerCase().includes(q) ||
          d.category.toLowerCase().includes(q);
        const matchCat = !this.filters.category || d.category === this.filters.category;
        const matchStatus = !this.filters.status || d.status === this.filters.status;
        const matchApp = !this.filters.applicationId || d.applicationId === this.filters.applicationId;
        return matchSearch && matchCat && matchStatus && matchApp;
      });

      container.innerHTML = `
        <div class="view-section">
          <div class="section-header-bar">
            <div class="section-title-group">
              <h2>Document Management</h2>
              <p>Upload, categorize, verify &amp; link supporting documents to insurance applications</p>
            </div>
            <div class="section-actions">
              <span class="badge badge-cyan">Browser Storage: ${storageInfo.usedKB} KB / ~${storageInfo.limitKB} KB</span>
            </div>
          </div>

          <div class="notice-banner notice-info">
            <span>${global.UIcons.icon('info', 18)}</span>
            <div>
              <strong>Frontend File API Demonstration:</strong> Uploaded files up to 700 KB are persisted as Base64 data in <code>localStorage</code>; larger files store a session preview/metadata entry to avoid exceeding browser storage limits. Real production platforms require encrypted server object storage and strict access controls.
            </div>
          </div>

          <!-- Upload Card -->
          <div class="card mb-3">
            <div class="card-header">
              <div>
                <h3 class="card-title">Upload Supporting Document</h3>
                <p class="card-subtitle">Select an application, document category, and file from your device</p>
              </div>
            </div>
            <form id="docUploadForm" class="card-body">
              <div class="form-grid-3">
                <div class="form-group">
                  <label class="form-label" for="docAppSelect">Link to Application <span class="required-star">*</span></label>
                  <select id="docAppSelect" class="form-control" required>
                    ${apps.map((a) => `
                      <option value="${a.id}" ${this.filters.applicationId === a.id ? 'selected' : ''}>
                        ${a.id} — ${global.AppUtils.escapeHtml(a.fullName)}
                      </option>
                    `).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="docCategorySelect">Document Category <span class="required-star">*</span></label>
                  <select id="docCategorySelect" class="form-control" required>
                    ${DOC_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label" for="docInitialStatus">Initial Status</label>
                  <select id="docInitialStatus" class="form-control">
                    ${DOC_STATUSES.map((s) => `<option value="${s}">${s}</option>`).join('')}
                  </select>
                </div>
              </div>

              <div class="form-group mt-2">
                <label class="form-label" for="docNotesInput">Verification / Review Notes</label>
                <input type="text" id="docNotesInput" class="form-control" placeholder="Optional document summary or notes..." />
              </div>

              <div class="dropzone mt-2" id="docDropzone">
                <input type="file" id="docFileInput" class="sr-only" />
                <div style="color:var(--primary-cyan);margin-bottom:6px;">${global.UIcons.icon('upload', 26)}</div>
                <div class="fw-600" id="docSelectedFileLabel">Click to browse or drag &amp; drop a file here</div>
                <div class="text-muted" style="font-size:0.78rem;margin-top:4px;">Supports PDF, PNG, JPG, TXT, DOCX (files &le; 700 KB saved permanently across refreshes)</div>
              </div>

              <div class="mt-3" style="text-align:right;">
                <button type="submit" class="btn btn-primary">${global.UIcons.icon('upload', 16)} Upload &amp; Link Document</button>
              </div>
            </form>
          </div>

          <!-- Search & Filter Toolbar -->
          <div class="filter-toolbar">
            <div class="filter-field filter-search">
              <label for="docSearchInput">Search Documents</label>
              <input type="search" id="docSearchInput" class="form-control" placeholder="Search file name, category or APP ID..." value="${global.AppUtils.escapeHtml(this.filters.search)}" />
            </div>
            <div class="filter-field">
              <label for="docFilterApp">Application</label>
              <select id="docFilterApp" class="form-control">
                <option value="">All Applications</option>
                ${apps.map((a) => `<option value="${a.id}" ${this.filters.applicationId === a.id ? 'selected' : ''}>${a.id} (${global.AppUtils.escapeHtml(a.fullName)})</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="docFilterCategory">Document Type</label>
              <select id="docFilterCategory" class="form-control">
                <option value="">All Categories</option>
                ${DOC_CATEGORIES.map((c) => `<option value="${c}" ${this.filters.category === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
            </div>
            <div class="filter-field">
              <label for="docFilterStatus">Status</label>
              <select id="docFilterStatus" class="form-control">
                <option value="">All Statuses</option>
                ${DOC_STATUSES.map((s) => `<option value="${s}" ${this.filters.status === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </div>
          </div>

          <!-- Documents Table -->
          <div class="card">
            <div class="table-wrapper">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Document ID</th>
                    <th>File Name</th>
                    <th>Application</th>
                    <th>Category</th>
                    <th>File Size</th>
                    <th>Upload Date</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length ? filtered.map((d) => {
                    const app = apps.find((a) => a.id === d.applicationId);
                    return `
                      <tr>
                        <td class="font-mono fw-600">${d.id}</td>
                        <td>
                          <div class="cell-primary">${global.AppUtils.escapeHtml(d.fileName)}</div>
                          <div class="cell-sub">By ${global.AppUtils.escapeHtml(d.uploadedBy || 'Underwriter')}</div>
                        </td>
                        <td>
                          <div class="font-mono fw-600">${d.applicationId}</div>
                          <div class="cell-sub">${global.AppUtils.escapeHtml(app ? app.fullName : 'N/A')}</div>
                        </td>
                        <td><span class="badge badge-cyan">${global.AppUtils.escapeHtml(d.category)}</span></td>
                        <td>${global.AppUtils.formatFileSize(d.fileSize)}</td>
                        <td>${global.AppUtils.formatDate(d.uploadDate)}</td>
                        <td>
                          <select class="form-control" style="padding:4px 8px;font-size:0.78rem;min-width:155px;" data-doc-status-change="${d.id}">
                            ${DOC_STATUSES.map((s) => `<option value="${s}" ${d.status === s ? 'selected' : ''}>${s}</option>`).join('')}
                          </select>
                        </td>
                        <td>
                          <div class="table-actions">
                            <button type="button" class="btn btn-sm btn-secondary" data-doc-view="${d.id}">View</button>
                            <button type="button" class="btn btn-sm btn-outline" data-doc-dl="${d.id}">Download</button>
                            <button type="button" class="btn btn-sm btn-danger" data-doc-del="${d.id}">${global.UIcons.icon('trash', 14)}</button>
                          </div>
                        </td>
                      </tr>
                    `;
                  }).join('') : `<tr><td colspan="8" style="text-align:center;padding:28px;">No documents match your filters.</td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;

      let selectedFile = null;
      const fileInput = document.getElementById('docFileInput');
      const dropzone = document.getElementById('docDropzone');
      const fileLabel = document.getElementById('docSelectedFileLabel');

      const setPickedFile = (file) => {
        selectedFile = file;
        if (file) {
          fileLabel.textContent = `Selected: ${file.name} (${global.AppUtils.formatFileSize(file.size)})`;
        }
      };

      dropzone.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', (e) => setPickedFile(e.target.files[0]));
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
      });
      dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer.files[0]) setPickedFile(e.dataTransfer.files[0]);
      });

      document.getElementById('docUploadForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!selectedFile) {
          global.AppUtils.showToast('No File Selected', 'Choose or drop a supporting document to upload.', 'error');
          return;
        }
        const appId = document.getElementById('docAppSelect').value;
        const category = document.getElementById('docCategorySelect').value;
        const status = document.getElementById('docInitialStatus').value;
        const notes = document.getElementById('docNotesInput').value.trim();
        const user = global.AuthService.getCurrentUser();
        const today = new Date().toISOString().slice(0, 10);

        const persistRecord = (dataUrl, storageNote = '') => {
          const docRecord = {
            id: global.StorageService.generateUniqueId('DOC-', 'documents', 'id', 1001),
            applicationId: appId,
            category,
            fileName: selectedFile.name,
            fileType: selectedFile.type || 'application/octet-stream',
            fileSize: selectedFile.size,
            uploadDate: today,
            status,
            uploadedBy: user ? user.fullName : 'Underwriter',
            notes: storageNote ? `${notes} (${storageNote})`.trim() : notes,
            dataUrl
          };
          const res = global.StorageService.addRecord('documents', docRecord);
          if (!res.ok) {
            global.AppUtils.showToast('Storage Limit Reached', res.error, 'error');
            return;
          }
          global.TimelineService.addEvent(appId, 'Documents Uploaded', `Uploaded ${category}: ${selectedFile.name} (${global.AppUtils.formatFileSize(selectedFile.size)}).`);
          if (status === 'Rejected' || status === 'Additional Document Required') {
            global.NotificationService.push('missing_documents', 'Document Attention Needed', `${docRecord.fileName} for ${appId} marked as ${status}.`, appId);
          }
          global.AppUtils.showToast('Document Uploaded', `${docRecord.fileName} linked to ${appId}.`, 'success');
          this.render(container);
        };

        if (selectedFile.size <= MAX_INLINE_FILE_BYTES) {
          const reader = new FileReader();
          reader.onload = () => persistRecord(reader.result);
          reader.onerror = () => global.AppUtils.showToast('File Read Error', 'Unable to read selected file.', 'error');
          reader.readAsDataURL(selectedFile);
        } else {
          // Manage browser storage limits gracefully for oversized files
          const placeholderUrl = 'data:text/plain;charset=utf-8,' + encodeURIComponent(
            `UnderwritePro Metadata Receipt\nFile Name: ${selectedFile.name}\nOriginal Size: ${global.AppUtils.formatFileSize(selectedFile.size)}\nNote: File exceeded 700 KB browser localStorage cap; metadata retained safely.`
          );
          persistRecord(placeholderUrl, 'Metadata persisted; file exceeded 700 KB localStorage inline limit');
        }
      });

      // Filters
      document.getElementById('docSearchInput').addEventListener('input', (e) => {
        this.filters.search = e.target.value;
        this.render(container);
      });
      document.getElementById('docFilterApp').addEventListener('change', (e) => {
        this.filters.applicationId = e.target.value;
        this.render(container);
      });
      document.getElementById('docFilterCategory').addEventListener('change', (e) => {
        this.filters.category = e.target.value;
        this.render(container);
      });
      document.getElementById('docFilterStatus').addEventListener('change', (e) => {
        this.filters.status = e.target.value;
        this.render(container);
      });

      // Status updates
      container.querySelectorAll('[data-doc-status-change]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const id = sel.getAttribute('data-doc-status-change');
          const doc = global.StorageService.getById('documents', id);
          if (!doc) return;
          const nextStatus = sel.value;
          global.StorageService.updateRecord('documents', id, { status: nextStatus });
          global.TimelineService.addEvent(doc.applicationId, 'Documents Reviewed', `${doc.fileName} (${doc.category}) status changed to ${nextStatus}.`);
          if (nextStatus === 'Rejected' || nextStatus === 'Additional Document Required') {
            global.NotificationService.push('missing_documents', 'Document Flagged', `${doc.fileName} on ${doc.applicationId} marked ${nextStatus}.`, doc.applicationId);
          }
          global.AppUtils.showToast('Document Status Updated', `${doc.fileName} is now ${nextStatus}.`, 'success');
        });
      });

      container.querySelectorAll('[data-doc-view]').forEach((btn) => {
        btn.addEventListener('click', () => this.openDocumentDetailsModal(btn.getAttribute('data-doc-view')));
      });
      container.querySelectorAll('[data-doc-dl]').forEach((btn) => {
        btn.addEventListener('click', () => this.downloadDocument(btn.getAttribute('data-doc-dl')));
      });
      container.querySelectorAll('[data-doc-del]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-doc-del');
          const doc = global.StorageService.getById('documents', id);
          global.AppUtils.confirmAction({
            title: `Delete Document ${id}?`,
            message: `Remove "${doc?.fileName}" from ${doc?.applicationId}?`,
            confirmLabel: 'Delete Document',
            onConfirm: () => {
              global.StorageService.deleteRecord('documents', id);
              global.AppUtils.showToast('Document Deleted', `${doc?.fileName} removed.`, 'info');
              this.render(container);
            }
          });
        });
      });
    },

    openDocumentDetailsModal(docId) {
      const doc = global.StorageService.getById('documents', docId);
      if (!doc) return;

      let previewHtml = `<p class="text-muted">Preview available via download (${global.AppUtils.escapeHtml(doc.fileType)}).</p>`;
      if (doc.dataUrl && String(doc.dataUrl).startsWith('data:image/')) {
        previewHtml = `<img src="${doc.dataUrl}" alt="${global.AppUtils.escapeHtml(doc.fileName)}" style="max-width:100%;max-height:360px;border-radius:8px;border:1px solid var(--border-color);" />`;
      } else if (doc.dataUrl && String(doc.dataUrl).startsWith('data:text/plain')) {
        const raw = decodeURIComponent(doc.dataUrl.split(',')[1] || '');
        previewHtml = `<pre style="background:var(--bg-subtle);padding:14px;border-radius:8px;overflow:auto;max-height:280px;font-size:0.82rem;white-space:pre-wrap;">${global.AppUtils.escapeHtml(raw)}</pre>`;
      }

      global.AppUtils.openModal({
        title: `Document Details – ${doc.id}`,
        size: 'lg',
        bodyHtml: `
          <div class="kv-grid mb-3">
            <div class="kv-item"><div class="kv-label">File Name</div><div class="kv-value">${global.AppUtils.escapeHtml(doc.fileName)}</div></div>
            <div class="kv-item"><div class="kv-label">Category</div><div class="kv-value">${global.AppUtils.escapeHtml(doc.category)}</div></div>
            <div class="kv-item"><div class="kv-label">Linked Application</div><div class="kv-value font-mono">${global.AppUtils.escapeHtml(doc.applicationId)}</div></div>
            <div class="kv-item"><div class="kv-label">Status</div><div class="kv-value">${global.AppUtils.getStatusBadge(doc.status)}</div></div>
            <div class="kv-item"><div class="kv-label">File Size</div><div class="kv-value">${global.AppUtils.formatFileSize(doc.fileSize)}</div></div>
            <div class="kv-item"><div class="kv-label">Upload Date / User</div><div class="kv-value">${global.AppUtils.formatDate(doc.uploadDate)} • ${global.AppUtils.escapeHtml(doc.uploadedBy)}</div></div>
          </div>
          ${doc.notes ? `<div class="kv-item mb-3"><div class="kv-label">Notes</div><div class="kv-value" style="font-weight:500;">${global.AppUtils.escapeHtml(doc.notes)}</div></div>` : ''}
          <div>
            <h4 class="mb-2">File Preview</h4>
            ${previewHtml}
          </div>
        `,
        footerHtml: `
          <button type="button" class="btn btn-primary" id="modalDlDocBtn">${global.UIcons.icon('download', 15)} Download File</button>
          <button type="button" class="btn btn-secondary" onclick="AppUtils.closeModal()">Close</button>
        `,
        onReady: () => {
          document.getElementById('modalDlDocBtn').addEventListener('click', () => this.downloadDocument(doc.id));
        }
      });
    },

    downloadDocument(docId) {
      const doc = global.StorageService.getById('documents', docId);
      if (!doc || !doc.dataUrl) {
        global.AppUtils.showToast('Download Unavailable', 'No file content stored for this document.', 'error');
        return;
      }
      const a = document.createElement('a');
      a.href = doc.dataUrl;
      a.download = doc.fileName || 'document.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  global.DocumentsModule = DocumentsModule;
})(window);
