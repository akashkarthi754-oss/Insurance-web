/* ==========================================================================
   UnderwritePro - Simulated Frontend Authentication Module
   NOTE: Educational frontend demonstration only. Production systems must use
   secure server-side authentication, password hashing, and HTTP-only tokens.
   ========================================================================== */

(function (global) {
  'use strict';

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PASSWORD_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

  function demoEncode(str) {
    // Simple deterministic obfuscation for localStorage demonstration only (NOT cryptographic security)
    return btoa(unescape(encodeURIComponent(`UWP_DEMO::${str}`)));
  }

  function applyAuthTheme() {
    if (!global.StorageService) return;
    const prefs = global.StorageService.getPrefs();
    document.documentElement.setAttribute('data-theme', prefs.theme || 'light');
  }

  function setFieldError(id, msg) {
    const input = document.getElementById(id);
    const err = document.getElementById(`${id}Error`);
    if (input) input.classList.toggle('is-invalid', Boolean(msg));
    if (err) err.textContent = msg || '';
  }

  function showFormAlert(elId, type, message) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = `form-alert show ${type === 'success' ? 'alert-success' : 'alert-error'}`;
    el.textContent = message;
  }

  function hideFormAlert(elId) {
    const el = document.getElementById(elId);
    if (el) {
      el.className = 'form-alert';
      el.textContent = '';
    }
  }

  function bindPasswordToggles() {
    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-toggle-password');
        const input = document.getElementById(targetId);
        if (!input) return;
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');
        if (global.UIcons) {
          btn.innerHTML = global.UIcons.icon(showing ? 'eye' : 'eyeOff', 17);
        }
      });
    });
  }

  const AuthService = {
    encodePassword: demoEncode,

    getCurrentUser() {
      const session = global.StorageService.getSession();
      if (!session || !session.userId) return null;
      const user = global.StorageService.getById('users', session.userId);
      return user || session;
    },

    requireAuth() {
      const session = global.StorageService.getSession();
      if (!session || !session.userId) {
        global.location.href = 'login.html';
        return null;
      }
      return this.getCurrentUser();
    },

    redirectIfAuthenticated() {
      const session = global.StorageService.getSession();
      if (session && session.userId) {
        global.location.href = 'index.html';
      }
    },

    login(email, password, rememberMe = true) {
      const users = global.StorageService.getCollection('users');
      const normalized = String(email || '').trim().toLowerCase();
      const matched = users.find((u) => String(u.email).toLowerCase() === normalized);
      if (!matched) {
        return { ok: false, error: 'No underwriter account found for that email address.' };
      }
      const expected = matched.passwordHash || demoEncode(matched.demoPassword || '');
      if (expected !== demoEncode(password) && matched.demoPassword !== password) {
        return { ok: false, error: 'Incorrect password. Please verify your credentials.' };
      }
      const now = new Date().toISOString();
      global.StorageService.updateRecord('users', matched.id, { lastLogin: now });
      const sessionPayload = {
        userId: matched.id,
        fullName: matched.fullName,
        email: matched.email,
        employeeId: matched.employeeId,
        department: matched.department,
        role: matched.role,
        rememberMe,
        loginAt: now
      };
      global.StorageService.setSession(sessionPayload, rememberMe);
      return { ok: true, user: matched };
    },

    register(payload) {
      const users = global.StorageService.getCollection('users');
      const email = String(payload.email || '').trim().toLowerCase();
      const employeeId = String(payload.employeeId || '').trim().toUpperCase();

      if (users.some((u) => String(u.email).toLowerCase() === email)) {
        return { ok: false, field: 'regEmail', error: 'An account with this email address already exists.' };
      }
      if (users.some((u) => String(u.employeeId).toUpperCase() === employeeId)) {
        return { ok: false, field: 'regEmployeeId', error: 'This Employee ID is already registered.' };
      }

      const newUser = {
        id: global.StorageService.generateUniqueId('USR-', 'users', 'id', 101),
        fullName: payload.fullName.trim(),
        email,
        passwordHash: demoEncode(payload.password),
        employeeId,
        department: payload.department,
        role: payload.role,
        phone: payload.phone || '',
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      };

      const res = global.StorageService.addRecord('users', newUser);
      if (!res.ok) return res;

      global.StorageService.setSession({
        userId: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        employeeId: newUser.employeeId,
        department: newUser.department,
        role: newUser.role,
        rememberMe: true,
        loginAt: newUser.createdAt
      }, true);

      return { ok: true, user: newUser };
    },

    logout() {
      global.StorageService.clearSession();
      global.location.href = 'login.html';
    },

    initLoginPage() {
      global.StorageService.init();
      applyAuthTheme();
      this.redirectIfAuthenticated();
      bindPasswordToggles();

      const form = document.getElementById('loginForm');
      const fillDemoBtn = document.getElementById('fillDemoBtn');
      const forgotBtn = document.getElementById('forgotPasswordBtn');
      const forgotModal = document.getElementById('forgotModal');
      const closeForgotBtn = document.getElementById('closeForgotModal');
      const cancelForgotBtn = document.getElementById('cancelForgotModal');
      const forgotForm = document.getElementById('forgotForm');

      if (fillDemoBtn) {
        fillDemoBtn.addEventListener('click', () => {
          document.getElementById('loginEmail').value = 'sarah.jenkins@underwritepro.demo';
          document.getElementById('loginPassword').value = 'Underwrite@2026';
          setFieldError('loginEmail', '');
          setFieldError('loginPassword', '');
          hideFormAlert('loginAlert');
        });
      }

      if (forgotBtn && forgotModal) {
        forgotBtn.addEventListener('click', () => forgotModal.classList.add('open'));
        const closeModal = () => forgotModal.classList.remove('open');
        if (closeForgotBtn) closeForgotBtn.addEventListener('click', closeModal);
        if (cancelForgotBtn) cancelForgotBtn.addEventListener('click', closeModal);
        forgotModal.addEventListener('click', (e) => {
          if (e.target === forgotModal) closeModal();
        });
      }

      if (forgotForm) {
        forgotForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const email = document.getElementById('forgotEmail').value.trim();
          const errEl = document.getElementById('forgotEmailError');
          const alertEl = document.getElementById('forgotAlert');
          if (!EMAIL_RE.test(email)) {
            errEl.textContent = 'Please enter a valid email address.';
            return;
          }
          errEl.textContent = '';
          const users = global.StorageService.getCollection('users');
          const found = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
          alertEl.className = `form-alert show ${found ? 'alert-success' : 'alert-error'}`;
          alertEl.textContent = found
            ? `Simulated demo notice: A password reset link would be dispatched to ${email} in a backend-connected environment. For this demo, use the demo password or register a new profile.`
            : 'No registered demo account matches that email address.';
        });
      }

      if (form) {
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          hideFormAlert('loginAlert');
          const email = document.getElementById('loginEmail').value.trim();
          const password = document.getElementById('loginPassword').value;
          const rememberMe = document.getElementById('rememberMe').checked;

          let valid = true;
          if (!email) {
            setFieldError('loginEmail', 'Email address is required.');
            valid = false;
          } else if (!EMAIL_RE.test(email)) {
            setFieldError('loginEmail', 'Please enter a valid email address.');
            valid = false;
          } else {
            setFieldError('loginEmail', '');
          }

          if (!password) {
            setFieldError('loginPassword', 'Password is required.');
            valid = false;
          } else if (password.length < 6) {
            setFieldError('loginPassword', 'Password must be at least 6 characters.');
            valid = false;
          } else {
            setFieldError('loginPassword', '');
          }

          if (!valid) return;

          const result = this.login(email, password, rememberMe);
          if (!result.ok) {
            showFormAlert('loginAlert', 'error', result.error);
            return;
          }

          showFormAlert('loginAlert', 'success', `Welcome back, ${result.user.fullName}. Redirecting to workspace...`);
          setTimeout(() => {
            global.location.href = 'index.html';
          }, 450);
        });
      }
    },

    initRegisterPage() {
      global.StorageService.init();
      applyAuthTheme();
      this.redirectIfAuthenticated();
      bindPasswordToggles();

      const form = document.getElementById('registerForm');
      if (!form) return;

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        hideFormAlert('registerAlert');

        const fullName = document.getElementById('regFullName').value.trim();
        const email = document.getElementById('regEmail').value.trim();
        const employeeId = document.getElementById('regEmployeeId').value.trim();
        const department = document.getElementById('regDepartment').value;
        const role = document.getElementById('regRole').value;
        const password = document.getElementById('regPassword').value;
        const confirmPassword = document.getElementById('regConfirmPassword').value;

        let valid = true;
        const check = (id, cond, msg) => {
          if (!cond) {
            setFieldError(id, msg);
            valid = false;
          } else {
            setFieldError(id, '');
          }
        };

        check('regFullName', fullName.length >= 3, 'Full name must be at least 3 characters.');
        check('regEmail', EMAIL_RE.test(email), 'Enter a valid corporate or personal email address.');
        check('regEmployeeId', /^[A-Za-z0-9-]{3,16}$/.test(employeeId), 'Employee ID must be 3–16 alphanumeric characters (e.g., EMP-409).');
        check('regDepartment', Boolean(department), 'Please select a department.');
        check('regRole', Boolean(role), 'Please select an underwriting role.');
        check('regPassword', PASSWORD_RE.test(password), 'Password needs 8+ chars, 1 uppercase, 1 lowercase, and 1 number.');
        check('regConfirmPassword', confirmPassword && confirmPassword === password, 'Passwords do not match.');

        if (!valid) return;

        const result = this.register({ fullName, email, employeeId, department, role, password });
        if (!result.ok) {
          if (result.field) setFieldError(result.field, result.error);
          showFormAlert('registerAlert', 'error', result.error);
          return;
        }

        showFormAlert('registerAlert', 'success', 'Account created! Launching your UnderwritePro dashboard...');
        setTimeout(() => {
          global.location.href = 'index.html';
        }, 550);
      });
    }
  };

  global.AuthService = AuthService;
})(window);
