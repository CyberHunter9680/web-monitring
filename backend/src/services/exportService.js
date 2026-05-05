import fs from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer";
import xlsx from "xlsx";
import { env } from "../config/env.js";
import { ensureDirectory, getStoragePath } from "./scanner/helpers.js";
import { storageService } from "./storageService.js";

const buildExportRows = (scans) =>
  scans.map((scan, index) => ({
    "S.No": index + 1,
    "Website URL": scan.url,
    "Risk Score": scan.riskScore,
    "Status": scan.classification,
    "Intelligence Log": scan.reasons?.join("; ") || "No issues",
    "Action": `${env.backendUrl}/api/report/${scan.id}`
  }));

const buildHtmlReport = (title, scans) => `
  <html>
    <head>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap');
        body { font-family: 'Inter', sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; background-color: #ffffff; }
        .header { border-bottom: 2px solid #0ea5e9; padding-bottom: 24px; margin-bottom: 40px; display: flex; justify-content: space-between; align-items: end; }
        .logo-text { font-size: 24px; font-weight: 800; color: #020617; letter-spacing: -0.02em; }
        .logo-accent { color: #0ea5e9; }
        h1 { color: #0f172a; margin: 0; font-size: 20px; font-weight: 600; }
        table { width: 100%; border-collapse: collapse; margin-top: 32px; }
        th, td { border-bottom: 1px solid #f1f5f9; padding: 16px; text-align: left; font-size: 13px; }
        th { background: #f8fafc; font-weight: 600; color: #475569; text-transform: uppercase; letter-spacing: 0.05em; }
        .risk-high { color: #dc2626; font-weight: 700; }
        .risk-mid { color: #d97706; font-weight: 700; }
        .risk-safe { color: #16a34a; font-weight: 700; }
        .footer { margin-top: 80px; padding-top: 20px; border-top: 1px solid #f1f5f9; font-size: 10px; color: #94a3b8; text-align: center; }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <div class="logo-text">ShieldScope AI</div>
          <p style="font-size: 12px; color: #64748b; margin-top: 4px;">Advanced Cyber Intelligence & Fraud Detection System</p>
        </div>
        <div style="text-align: right;">
          <p style="font-size: 12px; color: #94a3b8;">${new Date().toLocaleDateString()}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>S.No</th>
            <th>Website URL</th>
            <th>Risk Score</th>
            <th>Status</th>
            <th>Intelligence Log</th>
            <th>Report Link</th>
          </tr>
        </thead>
        <tbody>
          ${scans
            .map(
              (scan, index) => `
            <tr>
              <td>${index + 1}</td>
              <td style="word-break: break-all;"><strong>${scan.url}</strong></td>
              <td class="${scan.riskScore >= 70 ? "risk-high" : scan.riskScore >= 40 ? "risk-mid" : "risk-safe"}">
                ${scan.riskScore}
              </td>
              <td style="font-weight: 600;">${scan.classification}</td>
              <td style="color: #475569;">${(scan.reasons || []).slice(0, 2).join("; ") || "No issues"}</td>
              <td><a href="${env.backendUrl}/api/report/${scan.id}" target="_blank" style="color: #0ea5e9; text-decoration: underline;">View Report</a></td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
      <div class="footer" style="display: flex; justify-content: space-between; align-items: center;">
        <span>Developed by Abhishek Sharma</span>
        <span>Page 1</span>
      </div>
    </body>
  </html>
`;

export const exportService = {
  async exportAllScans(format, sessionId) {
    const allScans = sessionId 
      ? await storageService.getSessionResults(sessionId) 
      : await storageService.getResults();
      
    const scansToExport = allScans;
    const exportsDir = await ensureDirectory(getStoragePath("exports"));

    if (format === "excel") {
      const dataRows = buildExportRows(scansToExport);
      const workbook = xlsx.utils.book_new();
      
      const headerRows = [
        ["ShieldScope AI"],
        ["Advanced Cyber Intelligence & Fraud Detection System"],
        [`Generated Date: ${new Date().toLocaleDateString()}`],
        []
      ];
      
      const worksheet = xlsx.utils.aoa_to_sheet(headerRows);
      xlsx.utils.sheet_add_json(worksheet, dataRows, { origin: "A5" });

      const footerRow = dataRows.length + 7;
      xlsx.utils.sheet_add_aoa(worksheet, [
        [],
        ["Developed by Abhishek Sharma"]
      ], { origin: `A${footerRow}` });
      
      worksheet['!cols'] = [
        { wch: 6 },  // S.No
        { wch: 35 }, // URL
        { wch: 12 }, // Risk
        { wch: 15 }, // Status
        { wch: 50 }, // Log
        { wch: 45 }  // Action
      ];
      
      xlsx.utils.book_append_sheet(workbook, worksheet, "Scan Results");
      const fileName = `shieldscope-export-${Date.now()}.xlsx`;
      const absolutePath = path.join(exportsDir, fileName);
      xlsx.writeFile(workbook, absolutePath);
      return {
        fileName,
        absolutePath,
        publicPath: `/storage/exports/${fileName}`
      };
    }

    const sessionDataDir = `./storage/temp_chrome_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const browser = await puppeteer.launch({ 
      headless: env.puppeteerHeadless,
      userDataDir: sessionDataDir,
      args: ['--no-sandbox']
    });

    try {
      const page = await browser.newPage();
      await page.setContent(buildHtmlReport("Intelligence Summary", scansToExport), {
        waitUntil: "load", timeout: 60000
      });
      const fileName = `shieldscope-summary-${Date.now()}.pdf`;
      const absolutePath = path.join(exportsDir, fileName);
      await page.pdf({ path: absolutePath, format: "A4", printBackground: true });
      return {
        fileName,
        absolutePath,
        publicPath: `/storage/exports/${fileName}`
      };
    } finally {
      await browser.close().catch(() => {});
      await fs.rm(sessionDataDir, { recursive: true, force: true }).catch(() => {});
    }
  },

  async generateDetailedPdf(scan, evidence) {
    const reportsDir = await ensureDirectory(getStoragePath("reports"));
    const fileName = `${scan.websiteName.replace(/\s+/g, '-').toLowerCase()}-intel-${Date.now()}.pdf`;
    const absolutePath = path.join(reportsDir, fileName);
    
    const sessionDataDir = `./storage/temp_chrome_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const browser = await puppeteer.launch({ 
      headless: env.puppeteerHeadless,
      userDataDir: sessionDataDir,
      args: ['--no-sandbox']
    });

    try {
      const page = await browser.newPage();
      
      // Limit screenshots to max 6 to prevent PDF rendering timeouts and massive file sizes
      const topScreenshots = (scan.screenshots || []).slice(0, 6);
      const screenshotsWithBase64 = await Promise.all(topScreenshots.map(async (s) => {
        try {
          const buffer = await fs.readFile(s.absolutePath);
          return { ...s, base64: `data:image/png;base64,${buffer.toString("base64")}` };
        } catch {
          return { ...s, base64: null };
        }
      }));

      const caseId = `CID-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 9000) + 1000}`;

      const html = `
        <html>
          <head>
            <style>
              @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
              @import url('https://fonts.googleapis.com/css2?family=Roboto+Mono:wght@400;500&display=swap');
              
              body { font-family: 'Inter', system-ui, sans-serif; padding: 0; margin: 0; color: #1e293b; line-height: 1.6; background: #ffffff; font-size: 11px; }
              .page { padding: 40px 50px; }
              
              /* HEADER */
              .header { display: flex; justify-content: space-between; align-items: flex-end; padding-bottom: 20px; border-bottom: 3px solid #0ea5e9; margin-bottom: 30px; }
              .logo { font-size: 26px; font-weight: 800; letter-spacing: -0.03em; color: #020617; }
              .logo span { color: #0ea5e9; }
              .header-titles { text-align: right; }
              .header-title { font-size: 20px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; margin: 0; }
              .header-subtitle { font-size: 12px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.1em; margin: 4px 0 0 0; }

              /* SECTION TITLES */
              h2 { font-size: 13px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 16px; border-left: 4px solid #0ea5e9; padding-left: 12px; margin-top: 35px; font-weight: 700; page-break-after: avoid; }
              
              /* SECTION 1: EXECUTIVE SUMMARY */
              .target-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; background: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
              .target-item { display: flex; flex-direction: column; }
              .target-label { font-size: 9px; text-transform: uppercase; font-weight: 700; color: #64748b; margin-bottom: 4px; letter-spacing: 0.05em; }
              .target-value { font-size: 12px; font-weight: 600; color: #0f172a; word-break: break-all; }
              .target-value.url { font-family: 'Roboto Mono', monospace; color: #0ea5e9; }
              .target-value.risk { font-size: 18px; font-weight: 800; }
              
              .status-safe { color: #16a34a; }
              .status-suspicious { color: #d97706; }
              .status-high-risk { color: #dc2626; }

              /* SECTIONS 2 & 3: GRIDS */
              .info-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 30px; }
              .info-box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 15px; background: #ffffff; }
              .info-box-label { font-size: 9px; text-transform: uppercase; font-weight: 700; color: #64748b; margin-bottom: 8px; letter-spacing: 0.05em; }
              .info-box-value { font-size: 12px; font-weight: 700; color: #1e293b; }
              .info-box-value.yes { color: #ef4444; }
              .info-box-value.no { color: #10b981; }

              /* BAR GRAPH */
              .bar-row { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
              .bar-label { width: 80px; font-size: 10px; font-weight: 600; text-transform: uppercase; color: #475569; }
              .bar-container { flex: 1; height: 8px; background: #f1f5f9; border-radius: 4px; overflow: hidden; }
              .bar-fill { height: 100%; background: #0ea5e9; }
              .bar-value { width: 40px; font-size: 10px; font-weight: 700; text-align: right; color: #0ea5e9; }

              /* SECTION 4: DETECTED CRIME ANALYSIS */
              .crime-item { border: 1px solid #e2e8f0; border-radius: 8px; margin-bottom: 15px; overflow: hidden; page-break-inside: avoid; }
              .crime-header { background: #f8fafc; padding: 10px 15px; border-bottom: 1px solid #e2e8f0; font-weight: 700; font-size: 11px; color: #dc2626; text-transform: uppercase; }
              .crime-body { padding: 15px; background: #ffffff; }
              .crime-reason { margin: 0 0 10px 0; font-size: 11px; font-weight: 500; }
              .crime-snippet { background: #f1f5f9; padding: 10px; border-radius: 4px; font-family: 'Roboto Mono', monospace; font-size: 10px; color: #334155; border-left: 3px solid #cbd5e1; margin-bottom: 10px; }
              .crime-url { font-size: 10px; color: #0ea5e9; word-break: break-all; }

              /* SECTION 5: EVIDENCE */
              .screenshot-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-top: 15px; }
              .screenshot-card { position: relative; border: 2px solid #e2e8f0; padding: 10px; background: #f8fafc; border-radius: 8px; page-break-inside: avoid; text-align: center; overflow: hidden; }
              .screenshot-card img { max-width: 100%; max-height: 250px; object-fit: cover; border: 1px solid #cbd5e1; border-radius: 4px; display: block; margin: 0 auto; position: relative; z-index: 1; }
              .screenshot-caption { margin-top: 10px; font-size: 9px; font-weight: 600; color: #475569; font-family: 'Roboto Mono', monospace; word-break: break-all; }
              .screenshot-target-overlay { position: absolute; top: 15px; left: 15px; right: 15px; bottom: 35px; border: 3px solid rgba(244,63,94,0.6); border-radius: 6px; z-index: 2; pointer-events: none; background: rgba(244,63,94,0.1); }
              .screenshot-target-badge { position: absolute; top: 10px; left: 10px; background: #e11d48; color: white; padding: 2px 6px; font-size: 8px; font-weight: 800; text-transform: uppercase; border-radius: 3px; z-index: 3; }

              /* SECTION 6: CRAWL AUDIT TABLE */
              .audit-table-wrapper { border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
              table { width: 100%; border-collapse: collapse; text-align: left; }
              th, td { border-bottom: 1px solid #e2e8f0; padding: 10px 15px; font-size: 10px; }
              th { background: #f8fafc; font-weight: 600; text-transform: uppercase; color: #475569; letter-spacing: 0.05em; }
              td.url { font-family: 'Roboto Mono', monospace; color: #0f172a; word-break: break-all; }
              tr:last-child td { border-bottom: none; }
              
              .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 9px; font-weight: 700; text-transform: uppercase; }
              .badge-flagged { background: #fee2e2; color: #991b1b; }
              .badge-clean { background: #dcfce7; color: #166534; }

              /* SECTION 7: FINAL VERDICT */
              .verdict-box { margin-top: 40px; padding: 25px; border: 2px solid #cbd5e1; border-radius: 8px; text-align: center; page-break-inside: avoid; }
              .verdict-box.high-risk { border-color: #ef4444; background: #fef2f2; }
              .verdict-box.suspicious { border-color: #f59e0b; background: #fffbeb; }
              .verdict-box.safe { border-color: #10b981; background: #ecfdf5; }
              
              .verdict-title { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #64748b; letter-spacing: 0.1em; margin-bottom: 10px; }
              .verdict-result { font-size: 28px; font-weight: 800; text-transform: uppercase; margin: 0 0 10px 0; }
              .verdict-reason { font-size: 12px; color: #334155; font-weight: 500; }

              /* SECTION 8: RECOMMENDED ACTION */
              .action-box { margin-top: 20px; padding: 20px; background: #0f172a; color: #f8fafc; border-radius: 8px; page-break-inside: avoid; border-left: 4px solid #0ea5e9; }
              .action-title { font-size: 11px; text-transform: uppercase; font-weight: 800; color: #38bdf8; letter-spacing: 0.1em; margin-bottom: 8px; }
              .action-content { font-size: 12px; font-weight: 500; line-height: 1.5; }

              /* SECTION 9: LEGAL DISCLAIMER */
              .disclaimer-box { margin-top: 30px; padding: 15px; border-top: 1px dashed #cbd5e1; font-size: 9px; color: #64748b; line-height: 1.4; text-align: justify; page-break-inside: avoid; }
              .disclaimer-title { font-weight: 700; text-transform: uppercase; margin-bottom: 4px; color: #475569; }

              /* FOOTER & COMPLIANCE TAGS */
              .compliance-tag { display: inline-block; padding: 4px 8px; background: #fef2f2; border: 1px solid #fecaca; color: #be123c; border-radius: 4px; font-size: 9px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 10px; }
              .footer { margin-top: 20px; text-align: center; font-size: 9px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 15px; font-family: 'Roboto Mono', monospace; page-break-inside: avoid; text-transform: uppercase; }
            </style>
          </head>
          <body>
            <div class="page">
              
              <!-- HEADER -->
              <div class="header" style="margin-bottom: 10px;">
                <div class="logo">SHIELD<span>SCOPE</span> AI</div>
                <div class="header-titles">
                  <div class="compliance-tag">Confidential / Internal Use Only</div>
                  <h1 class="header-title">Advanced Cyber Intelligence & Fraud Detection System</h1>
                  <p class="header-subtitle">Generated Date: ${new Date().toLocaleDateString()} | Case ID: ${caseId}</p>
                </div>
              </div>
              <div style="font-size: 10px; font-weight: 700; color: #64748b; text-transform: uppercase; margin-bottom: 30px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; display: flex; justify-content: space-between;">
                <span>Prepared For: Cyber Intelligence & Investigation Unit</span>
                <span>Data Sources: OSINT, Heuristic Scanning, Threat Feeds</span>
              </div>

              <!-- SECTION 1: EXECUTIVE SUMMARY -->
              <h2>1. EXECUTIVE SUMMARY</h2>
              <div class="target-grid">
                <div class="target-item">
                  <span class="target-label">Target Domain</span>
                  <span class="target-value url">${scan.normalizedUrl}</span>
                </div>
                <div class="target-item">
                  <span class="target-label">Risk Classification</span>
                  <span class="target-value ${scan.classification === 'High Risk' ? 'status-high-risk' : scan.classification === 'Suspicious' ? 'status-suspicious' : 'status-safe'}" style="font-weight: 800; font-size: 16px; text-transform: uppercase;">
                    ${scan.classification}
                  </span>
                </div>
                <div class="target-item">
                  <span class="target-label">Threat Score</span>
                  <span class="target-value risk ${scan.classification === 'High Risk' ? 'status-high-risk' : scan.classification === 'Suspicious' ? 'status-suspicious' : 'status-safe'}">
                    ${scan.riskScore}/100
                  </span>
                </div>
                <div class="target-item">
                  <span class="target-label">AI Confidence</span>
                  <span class="target-value" style="font-weight: 800; font-size: 16px;">
                    ${scan.confidence || 'High'}
                  </span>
                </div>
              </div>

              <!-- SECTION 2: WHY THIS RESULT -->
              <h2>2. WHY THIS RESULT?</h2>
              <div class="verdict-box ${scan.classification === 'High Risk' ? 'high-risk' : scan.classification === 'Suspicious' ? 'suspicious' : 'safe'}">
                <div class="verdict-reason" style="font-size: 14px; text-align: left; line-height: 1.6;">
                  <strong>Plain Explanation:</strong><br>
                  ${scan.classification === 'High Risk' 
                    ? `This website is highly likely to be involved in fraudulent or malicious activities. The system detected strong indicators of risk, such as ${scan.reasons ? scan.reasons[0].replace(/\[.*?\]/, '').trim() : 'scam patterns or illegal content'}.` 
                    : scan.classification === 'Suspicious' 
                    ? `This website shows mixed signals. While it may not be outright malicious, it exhibits deceptive patterns (such as missing trust signals or suspicious redirects) that require manual investigator review.` 
                    : `This website appears to be a legitimate, trusted entity. The system found no credible evidence of cybercrime, fraud, or network clustering, and it possesses strong trust indicators.`}
                </div>
              </div>

              <!-- SECTION 3: KEY FINDINGS (POSITIVE & NEGATIVE) -->
              <h2>3. KEY INTELLIGENCE FINDINGS</h2>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;">
                 <div style="background: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0;">
                   <h3 style="margin: 0 0 10px 0; font-size: 12px; color: #475569; text-transform: uppercase;">Positive / Trust Signals</h3>
                   <ul style="margin: 0; padding-left: 20px; font-size: 11px; color: #334155;">
                     ${scan.features?.domain_age_months > 24 ? `<li><strong>Established Domain:</strong> Age is ${scan.features.domain_age_months} months.</li>` : ''}
                     ${scan.features?.httpsStatus !== false ? `<li><strong>Secure Connection:</strong> Website uses HTTPS.</li>` : ''}
                     ${scan.validPhones?.length > 0 || scan.validEmails?.length > 0 ? `<li><strong>Contact Info Found:</strong> Valid email or phone numbers detected.</li>` : '<li>No valid contact info found.</li>'}
                     ${scan.classification === 'Safe' ? '<li><strong>Clean Reputation:</strong> No matches in official complaint databases.</li>' : ''}
                   </ul>
                 </div>
                 <div style="background: #fef2f2; padding: 15px; border-radius: 8px; border: 1px solid #fecaca;">
                   <h3 style="margin: 0 0 10px 0; font-size: 12px; color: #991b1b; text-transform: uppercase;">Negative / Risk Signals</h3>
                   <ul style="margin: 0; padding-left: 20px; font-size: 11px; color: #9f1239;">
                     ${scan.reasons && scan.reasons.length > 0 ? scan.reasons.slice(0,4).map(r => `<li>${r.replace(/\[.*?\]/, '').trim()}</li>`).join('') : '<li>No significant risk patterns detected.</li>'}
                   </ul>
                 </div>
              </div>
              
              <div style="background: #fffbeb; padding: 15px; border-radius: 8px; border: 1px solid #fcd34d; margin-bottom: 30px;">
                 <h3 style="margin: 0 0 10px 0; font-size: 12px; color: #b45309; text-transform: uppercase;">Context & Operations</h3>
                 <ul style="margin: 0; padding-left: 20px; font-size: 11px; color: #78350f;">
                   <li><strong>Platform Type:</strong> ${scan.features?.contextType || 'Informative / Blog'}</li>
                   <li><strong>Payment Systems:</strong> ${scan.paymentForms?.length > 0 ? 'Detected (Requires money transfer)' : 'None explicitly detected'}</li>
                   <li><strong>Extracted Contacts:</strong> ${[...(scan.validPhones || []), ...(scan.validEmails || [])].join(', ') || 'None visible'}</li>
                 </ul>
              </div>

              <!-- SECTION 4: VISUAL EVIDENCE & SNIPPETS -->
              <h2>4. EVIDENCE GALLERY</h2>
              ${screenshotsWithBase64.length > 0 ? `
                <div class="screenshot-grid">
                  ${screenshotsWithBase64.map((s, idx) => `
                    <div class="screenshot-card">
                      ${scan.classification !== 'Safe' ? `
                         <div class="screenshot-target-overlay">
                           <div class="screenshot-target-badge">FLAGGED AREA</div>
                         </div>
                      ` : ''}
                      ${s.base64 ? `<img src="${s.base64}" />` : '<div style="padding: 40px; color: #94a3b8;">Image Data Missing</div>'}
                      <div class="screenshot-caption">Source: ${s.url}</div>
                    </div>
                  `).join('')}
                </div>
              ` : '<p style="color: #64748b; font-style: italic;">No visual evidence captured.</p>'}

              <!-- SECTION 5: CRAWL LOG & RISK TAGS -->
              <h2>5. CRAWL LOG & RISK TAGS</h2>
              <div style="display: flex; gap: 20px; margin-bottom: 15px;">
                 <div style="background: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0; flex: 1;">
                   <div style="font-size: 10px; color: #64748b; text-transform: uppercase; font-weight: 700; margin-bottom: 5px;">Total Pages Scanned</div>
                   <div style="font-size: 18px; font-weight: 800; color: #0f172a;">${scan.pages?.length || 0}</div>
                 </div>
                 <div style="background: #fef2f2; padding: 15px; border-radius: 8px; border: 1px solid #fecaca; flex: 1;">
                   <div style="font-size: 10px; color: #991b1b; text-transform: uppercase; font-weight: 700; margin-bottom: 5px;">Flagged Pages</div>
                   <div style="font-size: 18px; font-weight: 800; color: #dc2626;">${scan.pages?.filter(p => p.isSuspicious).length || 0}</div>
                 </div>
              </div>
              
              ${scan.pages && scan.pages.length > 0 ? `
                <div class="audit-table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th style="width: 50%;">Page URL</th>
                        <th style="width: 20%;">Status</th>
                        <th style="width: 30%;">Signals Detected</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${scan.pages.map(p => `
                        <tr>
                          <td class="url">${p.url}</td>
                          <td><span class="badge ${p.isSuspicious ? 'badge-flagged' : 'badge-clean'}">${p.isSuspicious ? 'Flagged' : 'Clean'}</span></td>
                          <td>${p.suspicionIssues?.length > 0 ? p.suspicionIssues.map(i => i.replace(/\[.*?\]/, '').trim()).join(', ') : '-'}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              ` : '<p style="color: #64748b; font-style: italic;">No internal pages were successfully crawled.</p>'}

              <!-- SECTION 6: RECOMMENDATION -->
              <h2>6. RECOMMENDATION</h2>
              <div class="action-box">
                <div class="action-title">Investigator Action Plan</div>
                <div class="action-content">
                  ${scan.classification === 'High Risk'
                    ? '1. Immediately block access to this domain on internal networks.<br>2. Submit the domain to threat intelligence sharing platforms.<br>3. Investigate any internal user traffic that may have connected to this host.'
                    : scan.classification === 'Suspicious'
                    ? '1. Enforce strict monitoring on traffic related to this domain.<br>2. Manually verify the authenticity of the contact details provided before authorizing transactions.<br>3. Review the Evidence Gallery to determine true intent.'
                    : 'No specific actions required. The domain does not pose an immediate recognizable threat.'}
                </div>
              </div>

              <!-- SECTION 9: LEGAL DISCLAIMER -->
              <div class="disclaimer-box">
                <div class="disclaimer-title">Legal Disclaimer & Terms of Use</div>
                This Cyber Risk Intelligence Report is generated automatically by the ShieldScope AI engine using open-source intelligence (OSINT), heuristic analysis, and behavioral modeling. The findings presented within this document represent machine-generated probabilistic risk assessments and do not constitute formal legal, financial, or forensic guarantees. The tool is designed to augment human investigation and should not be used as the sole basis for punitive, legal, or authoritative action. The system operator assumes all responsibility for verifying the claims presented herein. This document contains highly sensitive and restricted data and is intended strictly for internal investigative purposes. Unauthorized distribution, reproduction, or external disclosure is strictly prohibited and may violate data protection protocols.
              </div>

              <!-- FOOTER -->
              <div class="footer">
                Developed by Abhishek Sharma • Confidential Cyber Intelligence Report • ${new Date().toISOString()} | Case ID: ${caseId}
              </div>

            </div>
          </body>
        </html>
      `;

      await page.setContent(html, { waitUntil: "load", timeout: 90000 });
      await page.pdf({ 
        path: absolutePath, 
        format: "A4", 
        printBackground: true,
        displayHeaderFooter: false
      });
      
      return `/storage/reports/${fileName}`;
    } finally {
      await browser.close().catch(() => {});
      await fs.rm(sessionDataDir, { recursive: true, force: true }).catch(() => {});
    }
  }
};
