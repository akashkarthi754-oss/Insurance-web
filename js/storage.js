/* ==========================================================================
   UnderwritePro - Centralized Data Storage Manager (localStorage)
   ========================================================================== */

(function (global) {
  'use strict';

  const DATA_KEY = 'underwritepro_data_v1';
  const SESSION_KEY = 'underwritepro_session_v1';
  const PREFS_KEY = 'underwritepro_prefs_v1';

  const DEFAULT_PREFS = {
    theme: 'light',
    sidebarCollapsed: false,
    riskWeights: {
      age: 15,
      occupation: 10,
      lifestyle: 10,
      medical: 15,
      incomeToCoverage: 15,
      obligations: 10,
      claimsHistory: 15,
      productSpecific: 10
    },
    pricingConfig: {
      baseRatesPerThousand: {
        'Life Insurance': 2.8,
        'Health Insurance': 18.5,
        'Vehicle Insurance': 14.0,
        'Property Insurance': 3.6,
        'Travel Insurance': 11.5
      },
      riskLoadings: {
        'Low Risk': 0.0,
        'Medium Risk': 0.18,
        'High Risk': 0.42,
        'Critical Risk': 0.75
      },
      discounts: {
        noPriorClaims: 0.08,
        multiYearTerm: 0.05,
        verifiedDocs: 0.03
      }
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialState() {
    if (typeof global.createSampleData === 'function') {
      return deepClone(global.createSampleData());
    }
    return {
      users: [],
      applications: [],
      riskAssessments: [],
      guidelines: [],
      decisions: [],
      policies: [],
      documents: [],
      notes: [],
      notifications: [],
      timeline: []
    };
  }

  function loadRawData() {
    try {
      const raw = localStorage.getItem(DATA_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed;
    } catch (err) {
      console.error('Failed to parse UnderwritePro storage:', err);
      return null;
    }
  }

  function saveRawData(data) {
    try {
      const serialized = JSON.stringify(data);
      localStorage.setItem(DATA_KEY, serialized);
      return { ok: true };
    } catch (err) {
      console.error('Storage write failed:', err);
      return {
        ok: false,
        error: err && err.name === 'QuotaExceededError'
          ? 'Browser localStorage quota exceeded. Remove large documents or use smaller files.'
          : 'Unable to save data to browser storage.'
      };
    }
  }

  const StorageService = {
    init() {
      let data = loadRawData();
      if (!data || !Array.isArray(data.applications) || data.applications.length === 0) {
        data = createInitialState();
        saveRawData(data);
      } else {
        // Ensure all required collections exist
        const collections = [
          'users', 'applications', 'riskAssessments', 'guidelines',
          'decisions', 'policies', 'documents', 'notes', 'notifications', 'timeline'
        ];
        let modified = false;
        collections.forEach((key) => {
          if (!Array.isArray(data[key])) {
            data[key] = [];
            modified = true;
          }
        });
        if (modified) saveRawData(data);
      }
      this.getPrefs();
      return data;
    },

    getData() {
      const data = loadRawData();
      return data || this.init();
    },

    saveData(data) {
      return saveRawData(data);
    },

    getCollection(name) {
      const data = this.getData();
      return Array.isArray(data[name]) ? data[name] : [];
    },

    setCollection(name, records) {
      const data = this.getData();
      data[name] = records;
      return saveRawData(data);
    },

    getById(collectionName, id) {
      return this.getCollection(collectionName).find((item) => item.id === id) || null;
    },

    addRecord(collectionName, record) {
      const data = this.getData();
      if (!Array.isArray(data[collectionName])) data[collectionName] = [];
      if (record.id && data[collectionName].some((r) => r.id === record.id)) {
        return { ok: false, error: `Duplicate ID detected: ${record.id}` };
      }
      data[collectionName].unshift(record);
      const res = saveRawData(data);
      return res.ok ? { ok: true, record } : res;
    },

    updateRecord(collectionName, id, patch) {
      const data = this.getData();
      const list = data[collectionName] || [];
      const index = list.findIndex((item) => item.id === id);
      if (index === -1) return { ok: false, error: `Record ${id} not found.` };
      list[index] = Object.assign({}, list[index], patch);
      const res = saveRawData(data);
      return res.ok ? { ok: true, record: list[index] } : res;
    },

    deleteRecord(collectionName, id) {
      const data = this.getData();
      const list = data[collectionName] || [];
      const next = list.filter((item) => item.id !== id);
      if (next.length === list.length) {
        return { ok: false, error: `Record ${id} not found.` };
      }
      data[collectionName] = next;
      return saveRawData(data);
    },

    generateUniqueId(prefix, collectionName, field = 'id', startNum = 1001) {
      const items = this.getCollection(collectionName);
      const existing = new Set(items.map((item) => String(item[field] || '')));
      let maxNum = startNum - 1;
      items.forEach((item) => {
        const val = String(item[field] || '');
        const match = val.match(/(\d+)$/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!Number.isNaN(num) && num > maxNum) maxNum = num;
        }
      });
      let candidateNum = maxNum + 1;
      let candidate = `${prefix}${candidateNum}`;
      while (existing.has(candidate)) {
        candidateNum += 1;
        candidate = `${prefix}${candidateNum}`;
      }
      return candidate;
    },

    generateUniquePolicyNumber() {
      const policies = this.getCollection('policies');
      const existing = new Set(policies.map((p) => p.policyNumber));
      const year = new Date().getFullYear();
      let seq = 101;
      policies.forEach((p) => {
        const m = String(p.policyNumber || '').match(/(\d+)$/);
        if (m) {
          const n = parseInt(m[1], 10);
          if (n >= seq) seq = n + 1;
        }
      });
      let number = `UWP-${year}-${String(seq).padStart(6, '0')}`;
      while (existing.has(number)) {
        seq += 1;
        number = `UWP-${year}-${String(seq).padStart(6, '0')}`;
      }
      return number;
    },

    // Session
    getSession() {
      try {
        const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    },

    setSession(sessionObj, rememberMe = true) {
      const payload = JSON.stringify(sessionObj);
      if (rememberMe) {
        localStorage.setItem(SESSION_KEY, payload);
        sessionStorage.removeItem(SESSION_KEY);
      } else {
        sessionStorage.setItem(SESSION_KEY, payload);
        localStorage.removeItem(SESSION_KEY);
      }
    },

    clearSession() {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
    },

    // Preferences
    getPrefs() {
      try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (!raw) {
          localStorage.setItem(PREFS_KEY, JSON.stringify(DEFAULT_PREFS));
          return deepClone(DEFAULT_PREFS);
        }
        const parsed = JSON.parse(raw);
        return {
          theme: parsed.theme || 'light',
          sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
          riskWeights: Object.assign({}, DEFAULT_PREFS.riskWeights, parsed.riskWeights || {}),
          pricingConfig: {
            baseRatesPerThousand: Object.assign(
              {},
              DEFAULT_PREFS.pricingConfig.baseRatesPerThousand,
              parsed.pricingConfig && parsed.pricingConfig.baseRatesPerThousand
            ),
            riskLoadings: Object.assign(
              {},
              DEFAULT_PREFS.pricingConfig.riskLoadings,
              parsed.pricingConfig && parsed.pricingConfig.riskLoadings
            ),
            discounts: Object.assign(
              {},
              DEFAULT_PREFS.pricingConfig.discounts,
              parsed.pricingConfig && parsed.pricingConfig.discounts
            )
          }
        };
      } catch (e) {
        return deepClone(DEFAULT_PREFS);
      }
    },

    savePrefs(patch) {
      const current = this.getPrefs();
      const updated = Object.assign({}, current, patch);
      localStorage.setItem(PREFS_KEY, JSON.stringify(updated));
      return updated;
    },

    resetPrefs() {
      localStorage.setItem(PREFS_KEY, JSON.stringify(DEFAULT_PREFS));
      return deepClone(DEFAULT_PREFS);
    },

    resetToSampleData() {
      const fresh = createInitialState();
      saveRawData(fresh);
      return fresh;
    },

    getStorageUsageInfo() {
      let totalBytes = 0;
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        const val = localStorage.getItem(key) || '';
        totalBytes += (key.length + val.length) * 2;
      }
      const approxLimitBytes = 5 * 1024 * 1024; // ~5MB typical browser cap
      return {
        usedKB: Math.round(totalBytes / 1024),
        limitKB: Math.round(approxLimitBytes / 1024),
        percent: Math.min(100, Math.round((totalBytes / approxLimitBytes) * 100))
      };
    }
  };

  global.StorageService = StorageService;
})(window);
