/* ==========================================================================
   UnderwritePro - Chart Wrapper (Uses Chart.js when available, Canvas Fallback Offline)
   ========================================================================== */

(function (global) {
  'use strict';

  const registry = new Map();

  function getThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      text: isDark ? '#CBD5E1' : '#334155',
      muted: isDark ? '#94A3B8' : '#64748B',
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
      surface: isDark ? '#111827' : '#FFFFFF'
    };
  }

  function destroyChart(canvasId) {
    const existing = registry.get(canvasId);
    if (existing) {
      if (typeof existing.destroy === 'function') {
        existing.destroy();
      }
      registry.delete(canvasId);
    }
  }

  /* Lightweight Offline Canvas 2D Fallback Renderer */
  function renderCanvasFallback(canvas, config) {
    const parent = canvas.parentElement;
    const width = Math.max(260, (parent && parent.clientWidth) || 400);
    const height = Math.max(220, (parent && parent.clientHeight) || 260);
    const dpr = global.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const theme = getThemeColors();
    const type = config.type;
    const labels = (config.data && config.data.labels) || [];
    const datasets = (config.data && config.data.datasets) || [];

    if (!labels.length || !datasets.length) {
      ctx.fillStyle = theme.muted;
      ctx.font = '13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('No data available for chart', width / 2, height / 2);
      return { destroy() {} };
    }

    if (type === 'doughnut' || type === 'pie') {
      const ds = datasets[0];
      const values = ds.data.map((v) => Number(v) || 0);
      const total = values.reduce((a, b) => a + b, 0);
      const colors = Array.isArray(ds.backgroundColor) ? ds.backgroundColor : ['#0891B2', '#16A34A', '#EAB308', '#F97316', '#DC2626'];

      const legendW = width > 360 ? 140 : 0;
      const chartW = width - legendW;
      const cx = chartW / 2;
      const cy = height / 2 - (legendW === 0 ? 16 : 0);
      const radius = Math.max(46, Math.min(chartW, height - (legendW === 0 ? 34 : 16)) * 0.36);

      if (total <= 0) {
        ctx.strokeStyle = theme.grid;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = theme.muted;
        ctx.font = '12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('No records', cx, cy + 4);
      } else {
        let start = -Math.PI / 2;
        values.forEach((val, idx) => {
          if (val <= 0) return;
          const slice = (val / total) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, radius, start, start + slice);
          ctx.closePath();
          ctx.fillStyle = colors[idx % colors.length];
          ctx.fill();
          ctx.strokeStyle = theme.surface;
          ctx.lineWidth = 2;
          ctx.stroke();
          start += slice;
        });

        if (type === 'doughnut') {
          ctx.beginPath();
          ctx.arc(cx, cy, radius * 0.56, 0, Math.PI * 2);
          ctx.fillStyle = theme.surface;
          ctx.fill();
          ctx.fillStyle = theme.text;
          ctx.font = 'bold 18px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(total), cx, cy + 4);
          ctx.fillStyle = theme.muted;
          ctx.font = '10px Inter, sans-serif';
          ctx.fillText('TOTAL', cx, cy + 18);
        }
      }

      // Legend
      ctx.textAlign = 'left';
      ctx.font = '11px Inter, sans-serif';
      labels.forEach((lbl, idx) => {
        const lx = legendW ? chartW + 6 : 12 + (idx % 2) * (width / 2 - 12);
        const ly = legendW ? 26 + idx * 24 : height - 28 + Math.floor(idx / 2) * 14;
        ctx.fillStyle = colors[idx % colors.length];
        ctx.fillRect(lx, ly - 8, 10, 10);
        ctx.fillStyle = theme.text;
        const val = values[idx] || 0;
        const txt = `${String(lbl).slice(0, 15)} (${val})`;
        ctx.fillText(txt, lx + 15, ly);
      });
      return { destroy() {} };
    }

    // Bar & Line Charts
    const padL = 44;
    const padR = 18;
    const padT = 30;
    const padB = 38;
    const plotW = Math.max(80, width - padL - padR);
    const plotH = Math.max(80, height - padT - padB);

    const allVals = datasets.flatMap((ds) => ds.data.map((v) => Number(v) || 0));
    const maxVal = Math.max(4, ...allVals);
    const yMax = Math.ceil(maxVal * 1.15);

    // Legend at top
    let legX = padL;
    ctx.font = '11px Inter, sans-serif';
    datasets.forEach((ds) => {
      const c = Array.isArray(ds.backgroundColor) ? ds.backgroundColor[0] : (ds.borderColor || ds.backgroundColor || '#0891B2');
      ctx.fillStyle = c;
      ctx.fillRect(legX, 8, 10, 10);
      ctx.fillStyle = theme.text;
      const lbl = ds.label || '';
      ctx.fillText(lbl, legX + 14, 17);
      legX += ctx.measureText(lbl).width + 30;
    });

    // Gridlines & Y labels
    ctx.strokeStyle = theme.grid;
    ctx.fillStyle = theme.muted;
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i += 1) {
      const y = padT + (plotH * i) / 4;
      const val = Math.round(yMax * (1 - i / 4));
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(width - padR, y);
      ctx.stroke();
      ctx.fillText(String(val), padL - 6, y + 3);
    }

    const n = labels.length;
    const step = plotW / Math.max(1, n);

    if (type === 'bar') {
      const dsCount = datasets.length;
      const groupW = step * 0.72;
      const barW = Math.max(6, groupW / dsCount - 2);
      labels.forEach((lbl, i) => {
        const groupStart = padL + i * step + (step - groupW) / 2;
        datasets.forEach((ds, dIdx) => {
          const val = Number(ds.data[i]) || 0;
          const barH = (val / yMax) * plotH;
          const bx = groupStart + dIdx * (barW + 2);
          const by = padT + plotH - barH;
          const color = Array.isArray(ds.backgroundColor)
            ? ds.backgroundColor[i % ds.backgroundColor.length]
            : (ds.backgroundColor || '#0891B2');
          ctx.fillStyle = color;
          ctx.fillRect(bx, by, barW, barH);
        });

        ctx.fillStyle = theme.muted;
        ctx.font = '10px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(lbl).slice(0, 10), padL + i * step + step / 2, height - 14);
      });
    } else if (type === 'line') {
      datasets.forEach((ds) => {
        const color = ds.borderColor || '#0891B2';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        labels.forEach((lbl, i) => {
          const val = Number(ds.data[i]) || 0;
          const px = padL + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
          const py = padT + plotH - (val / yMax) * plotH;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        labels.forEach((lbl, i) => {
          const val = Number(ds.data[i]) || 0;
          const px = padL + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
          const py = padT + plotH - (val / yMax) * plotH;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = theme.surface;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
      });

      ctx.fillStyle = theme.muted;
      ctx.font = '10px Inter, sans-serif';
      ctx.textAlign = 'center';
      labels.forEach((lbl, i) => {
        const px = padL + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
        ctx.fillText(String(lbl).slice(0, 10), px, height - 14);
      });
    }

    return { destroy() {} };
  }

  const ChartHelper = {
    render(canvasId, config) {
      const canvas = document.getElementById(canvasId);
      if (!canvas) return null;
      destroyChart(canvasId);

      const theme = getThemeColors();
      if (typeof global.Chart === 'function') {
        const mergedOptions = Object.assign(
          {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: {
                labels: { color: theme.text, font: { family: 'Inter, sans-serif', size: 11 } }
              }
            }
          },
          config.options || {}
        );

        if (config.type === 'bar' || config.type === 'line') {
          mergedOptions.scales = Object.assign(
            {
              x: { ticks: { color: theme.muted }, grid: { color: theme.grid } },
              y: { beginAtZero: true, ticks: { color: theme.muted, precision: 0 }, grid: { color: theme.grid } }
            },
            mergedOptions.scales || {}
          );
        }

        const chart = new global.Chart(canvas.getContext('2d'), {
          type: config.type,
          data: config.data,
          options: mergedOptions
        });
        registry.set(canvasId, chart);
        return chart;
      }

      const fallback = renderCanvasFallback(canvas, config);
      registry.set(canvasId, fallback);
      return fallback;
    },

    destroyAll() {
      Array.from(registry.keys()).forEach((id) => destroyChart(id));
    }
  };

  global.ChartHelper = ChartHelper;
})(window);
