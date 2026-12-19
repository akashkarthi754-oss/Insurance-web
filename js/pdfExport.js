/* ==========================================================================
   UnderwritePro - PDF Export Helper (Uses jsPDF when loaded, Pure-JS PDF 1.4 Fallback)
   ========================================================================== */

(function (global) {
  'use strict';

  function sanitizePdfText(str) {
    return String(str || '')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function wrapLine(text, maxChars) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let current = '';
    words.forEach((w) => {
      if (!current) {
        current = w;
      } else if ((current + ' ' + w).length <= maxChars) {
        current += ' ' + w;
      } else {
        lines.push(current);
        current = w;
      }
    });
    if (current) lines.push(current);
    return lines.length ? lines : [''];
  }

  /* Pure-JS Multi-Page Valid PDF 1.4 Binary Builder */
  function buildFallbackPdfBlob(title, subtitle, sections) {
    const pagesContent = [];
    const linesPerPage = 48;
    const allEntries = [];

    allEntries.push({ text: title, bold: true, size: 15 });
    if (subtitle) allEntries.push({ text: subtitle, bold: false, size: 10 });
    allEntries.push({ text: '-----------------------------------------------------------------------------------', bold: false, size: 9 });

    sections.forEach((sec) => {
      if (sec.heading) {
        allEntries.push({ text: '', bold: false, size: 10 });
        allEntries.push({ text: sec.heading, bold: true, size: 12 });
      }
      (sec.lines || []).forEach((ln) => {
        wrapLine(ln, 88).forEach((wrapped) => {
          allEntries.push({ text: wrapped, bold: false, size: 9.5 });
        });
      });
    });

    for (let i = 0; i < allEntries.length; i += linesPerPage) {
      const slice = allEntries.slice(i, i + linesPerPage);
      const streamLines = ['BT', '/F1 10 Tf'];
      let y = 760;
      slice.forEach((entry) => {
        const font = entry.bold ? '/F2' : '/F1';
        streamLines.push(`${font} ${entry.size} Tf`);
        streamLines.push(`1 0 0 1 44 ${y} Tm`);
        streamLines.push(`(${sanitizePdfText(entry.text)}) Tj`);
        y -= entry.size + 5;
      });
      streamLines.push('ET');
      pagesContent.push(streamLines.join('\n'));
    }

    const objects = [];
    // 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
    objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    const pageObjIds = [];
    const contentObjIds = [];
    let nextId = 5;
    pagesContent.forEach(() => {
      pageObjIds.push(nextId++);
      contentObjIds.push(nextId++);
    });
    objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`);
    objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
    objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

    pagesContent.forEach((stream, idx) => {
      const pId = pageObjIds[idx];
      const cId = contentObjIds[idx];
      objects.push(`${pId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cId} 0 R >>\nendobj\n`);
      objects.push(`${cId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
    });

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    objects.forEach((obj) => {
      offsets.push(pdf.length);
      pdf += obj;
    });
    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i < offsets.length; i += 1) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

    return new Blob([pdf], { type: 'application/pdf' });
  }

  const PdfExporter = {
    downloadDocument({ fileName = 'UnderwritePro_Document.pdf', title, subtitle, sections = [] }) {
      if (global.jspdf && typeof global.jspdf.jsPDF === 'function') {
        const doc = new global.jspdf.jsPDF({ unit: 'pt', format: 'letter' });
        const pageH = doc.internal.pageSize.getHeight();
        const pageW = doc.internal.pageSize.getWidth();
        let y = 48;

        // Branded Header Bar
        doc.setFillColor(8, 145, 178);
        doc.rect(0, 0, pageW, 64, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text(title, 40, 32);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        if (subtitle) doc.text(subtitle, 40, 49);

        y = 90;
        doc.setTextColor(15, 23, 42);

        sections.forEach((sec) => {
          if (y > pageH - 70) {
            doc.addPage();
            y = 48;
          }
          if (sec.heading) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.setTextColor(8, 145, 178);
            doc.text(sec.heading, 40, y);
            y += 16;
            doc.setDrawColor(203, 213, 225);
            doc.line(40, y - 10, pageW - 40, y - 10);
          }

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9.5);
          doc.setTextColor(51, 65, 85);

          (sec.lines || []).forEach((ln) => {
            const wrapped = doc.splitTextToSize(String(ln), pageW - 80);
            wrapped.forEach((wLine) => {
              if (y > pageH - 46) {
                doc.addPage();
                y = 48;
              }
              doc.text(wLine, 40, y);
              y += 14;
            });
          });
          y += 8;
        });

        doc.save(fileName);
        return;
      }

      // Offline pure-JS PDF fallback
      const blob = buildFallbackPdfBlob(title, subtitle, sections);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };

  global.PdfExporter = PdfExporter;
})(window);
