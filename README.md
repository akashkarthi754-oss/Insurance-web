# UnderwritePro – Comprehensive Insurance Underwriting Management System

**UnderwritePro** is a responsive, frontend-only SaaS web application built with HTML5, CSS3, and modular vanilla JavaScript for managing end-to-end insurance underwriting workflows.

## Project Structure

```
├── index.html          # Main application shell & SPA workspace
├── login.html          # Underwriter login page
├── register.html       # Underwriter registration page
├── css/
│   ├── style.css       # Core cyan-and-white theme, dark mode & shell layout
│   ├── dashboard.css   # KPI cards, charts, risk gauges & pricing styles
│   ├── forms.css       # Validation, conditional fieldsets & filter toolbars
│   ├── tables.css      # Data tables, timeline rail & internal notes styling
│   └── responsive.css  # Desktop, tablet, mobile & print breakpoints
├── js/
│   ├── app.js          # Router, shared UI utils, modals, theme & settings
│   ├── auth.js         # Simulated authentication & session persistence
│   ├── chartHelper.js  # Chart.js integration with offline Canvas fallback
│   ├── data.js         # Realistic 18-application fictional sample dataset
│   ├── storage.js      # Centralized localStorage persistence & ID generators
│   ├── icons.js        # Inline SVG icon registry
│   ├── pdfExport.js    # jsPDF integration with pure-JS PDF 1.4 fallback
│   ├── dashboard.js    # Dynamic KPIs, analytics charts & performance metrics
│   ├── applications.js # CRUD, search/filter/sort, conditional fields & notes
│   ├── riskAssessment.js # Weighted factor scoring engine (0–100)
│   ├── guidelines.js   # Guidelines CRUD & automated compliance rules engine
│   ├── pricing.js      # Dynamic illustrative premium calculator
│   ├── decisions.js    # Approve, Decline, More Info, Senior Referral, Counter Offer
│   ├── policies.js     # Policy issuance, duplicate guard, PDF & print certificates
│   ├── documents.js    # File API upload, previews, verification & storage guard
│   ├── reports.js      # 6 report types with CSV, PDF & print exports
│   ├── timeline.js     # Automatic chronological event tracking
│   └── notifications.js# In-app notification popover & unread management
└── assets/
    ├── icons/logo.svg
    └── images/brand-banner.svg
```

## Educational Disclaimers

1. **Simulated Authentication:** Login and registration use browser `localStorage` for demonstration only and are **not** production-grade security. Production platforms must implement secure server-side authentication and access control.
2. **Illustrative Risk & Pricing Models:** Risk factor weights, score bands (`0–25` Low, `26–50` Medium, `51–75` High, `76–100` Critical), underwriting rules, and sample premium rates are educational assumptions, not actuarially validated models or real insurer tariffs.
3. **Browser File Storage Limits:** Supporting documents use the browser File API and `localStorage` (with a 700 KB inline storage guard). Real insurance systems require encrypted server/object storage.

## Running Locally

Open `login.html` (or serve the folder with any static HTTP server such as VS Code Live Server or `python -m http.server 8080`).

- **Demo Account:** `sarah.jenkins@underwritepro.demo` / `Underwrite@2026` (or click **Auto-Fill** on the login page).

## 🌐 Live Website

Explore the Insurance Policy Management Website:

🔗 **[Visit Live Website](https://akashkarthi754-oss.github.io/Insurance-web/)**

A user-friendly web application designed to simplify insurance policy management and provide easy access to insurance-related information.

