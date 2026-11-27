/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { jsPDF } from 'jspdf';
import { GeneratedImage, SearchResultItem } from '../types';

interface LoadedImageData {
  pngDataUrl: string;
  width: number;
  height: number;
}

/**
 * Normalizes typography and strips basic Markdown formatting so jsPDF's built-in
 * Helvetica font renders clean, readable text without missing-glyph artifacts.
 */
function cleanPdfText(input: string): string {
  if (!input) return '';
  return input
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Converts any data URL / image source into a normalized PNG data URL
 * along with its natural pixel dimensions for reliable jsPDF embedding.
 */
async function loadImageAsPng(src: string): Promise<LoadedImageData> {
  const img = new window.Image();
  img.crossOrigin = 'anonymous';

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Failed to load infographic image for PDF export.'));
    img.src = src;
  });

  const width = img.naturalWidth || img.width || 1280;
  const height = img.naturalHeight || img.height || 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context for PDF image conversion.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  return {
    pngDataUrl: canvas.toDataURL('image/png'),
    width,
    height,
  };
}

export interface ExportPdfOptions {
  image: GeneratedImage;
  facts?: string[];
  searchResults?: SearchResultItem[];
}

export async function exportInfographicReportPdf({
  image,
  facts: overrideFacts,
  searchResults: overrideSources,
}: ExportPdfOptions): Promise<string> {
  const facts = (overrideFacts && overrideFacts.length > 0 ? overrideFacts : image.facts) || [];
  const searchResults =
    (overrideSources && overrideSources.length > 0 ? overrideSources : image.searchResults) || [];

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const margin = 15;
  const contentWidth = pageWidth - margin * 2; // 180mm
  const footerReservedHeight = 16;
  const maxBodyY = pageHeight - footerReservedHeight;

  const topicTitle = cleanPdfText(image.prompt || 'Visual Knowledge Report');
  const generatedDate = new Date(image.timestamp || Date.now()).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const drawContinuationHeader = () => {
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, pageWidth, 14, 'F');
    doc.setFillColor(6, 182, 212); // cyan-500
    doc.rect(0, 14, pageWidth, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(34, 211, 238);
    doc.text('INFOGENIUS VISION  |  RESEARCH & VISUAL REPORT', margin, 8.8);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(203, 213, 225);
    const shortTitle = topicTitle.length > 52 ? `${topicTitle.slice(0, 49)}...` : topicTitle;
    doc.text(shortTitle, pageWidth - margin, 8.8, { align: 'right' });
  };

  let cursorY = 0;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > maxBodyY) {
      doc.addPage();
      drawContinuationHeader();
      cursorY = 24;
    }
  };

  const drawSectionHeading = (title: string, subtitle?: string) => {
    ensureSpace(16);
    doc.setFillColor(6, 182, 212); // cyan-500 accent bar
    doc.rect(margin, cursorY, 2.5, 6, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin + 5.5, cursorY + 4.7);

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(subtitle, pageWidth - margin, cursorY + 4.6, { align: 'right' });
    }

    cursorY += 8.5;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, cursorY, pageWidth - margin, cursorY);
    cursorY += 5.5;
  };

  // =========================================================================
  // 1. COVER / TITLE BANNER (PAGE 1)
  // =========================================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  const titleLines: string[] = doc.splitTextToSize(topicTitle, contentWidth);
  const titleLineHeight = 7;
  const headerHeight = 32 + titleLines.length * titleLineHeight;

  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, headerHeight, 'F');

  // Bottom cyan accent stripe
  doc.setFillColor(6, 182, 212);
  doc.rect(0, headerHeight, pageWidth, 1.4, 'F');

  // Brand Eyebrow
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(34, 211, 238);
  doc.text('INFOGENIUS VISION  •  COMPILED VISUAL RESEARCH REPORT', margin, 12);

  // Main Report Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  let titleY = 22;
  for (const line of titleLines) {
    doc.text(line, margin, titleY);
    titleY += titleLineHeight;
  }

  // Metadata Strip inside dark header
  const metaY = headerHeight - 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  const metaParts = [
    `Audience: ${cleanPdfText(image.level || 'General')}`,
    `Aesthetic: ${cleanPdfText(image.style || 'Default')}`,
    `Language: ${cleanPdfText(image.language || 'English')}`,
    `Generated: ${cleanPdfText(generatedDate)}`,
  ];
  doc.text(metaParts.join('   |   '), margin, metaY);

  cursorY = headerHeight + 10;

  // =========================================================================
  // 2. VISUAL INFOGRAPHIC SECTION
  // =========================================================================
  drawSectionHeading('VISUAL INFOGRAPHIC', '16:9 High-Resolution Diagram');

  try {
    const loaded = await loadImageAsPng(image.data);
    const aspectRatio = loaded.width / loaded.height;

    let imgW = contentWidth;
    let imgH = imgW / aspectRatio;
    const maxImgHeight = 112;
    if (imgH > maxImgHeight) {
      imgH = maxImgHeight;
      imgW = imgH * aspectRatio;
    }

    ensureSpace(imgH + 10);

    const imgX = margin + (contentWidth - imgW) / 2;

    // Subtle light frame around the infographic
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.4);
    doc.roundedRect(imgX - 1.5, cursorY - 1.5, imgW + 3, imgH + 3, 2, 2, 'FD');

    doc.addImage(loaded.pngDataUrl, 'PNG', imgX, cursorY, imgW, imgH, undefined, 'FAST');
    cursorY += imgH + 9;
  } catch (imgErr) {
    console.warn('Could not embed infographic image into PDF:', imgErr);
    ensureSpace(16);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(185, 28, 28);
    doc.text('Infographic image could not be embedded.', margin, cursorY);
    cursorY += 10;
  }

  // =========================================================================
  // 3. RESEARCH NOTES & KEY FINDINGS SECTION
  // =========================================================================
  drawSectionHeading(
    'RESEARCH NOTES & KEY FINDINGS',
    facts.length > 0 ? `${facts.length} Grounded Insights` : 'Summary'
  );

  if (facts.length > 0) {
    facts.forEach((rawFact, index) => {
      const factText = cleanPdfText(rawFact);
      if (!factText) return;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const wrappedLines: string[] = doc.splitTextToSize(factText, contentWidth - 16);
      const lineHeight = 5;
      const cardHeight = Math.max(11, wrappedLines.length * lineHeight + 5);

      ensureSpace(cardHeight + 3);

      // Soft card background with left cyan border
      doc.setFillColor(248, 250, 252); // slate-50
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.roundedRect(margin, cursorY, contentWidth, cardHeight, 1.5, 1.5, 'FD');

      doc.setFillColor(6, 182, 212);
      doc.rect(margin, cursorY, 1.5, cardHeight, 'F');

      // Number badge
      const badgeLabel = String(index + 1).padStart(2, '0');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(8, 145, 178); // cyan-600
      doc.text(badgeLabel, margin + 4.5, cursorY + 6.2);

      // Fact copy
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59); // slate-800
      let lineY = cursorY + 6;
      for (const line of wrappedLines) {
        doc.text(line, margin + 12, lineY);
        lineY += lineHeight;
      }

      cursorY += cardHeight + 3;
    });
    cursorY += 4;
  } else {
    ensureSpace(14);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'No structured research bullet notes were captured for this visual.',
      margin,
      cursorY
    );
    cursorY += 10;
  }

  // =========================================================================
  // 4. VERIFIED RESEARCH SOURCES & CITATIONS SECTION
  // =========================================================================
  drawSectionHeading(
    'RESEARCH SOURCES & CITATIONS',
    searchResults.length > 0 ? `${searchResults.length} Sources` : 'Citations'
  );

  if (searchResults.length > 0) {
    searchResults.forEach((source, index) => {
      const sourceTitle = cleanPdfText(source.title || 'Reference Source');
      const sourceUrl = (source.url || '').trim();

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const titleLinesWrapped: string[] = doc.splitTextToSize(
        `[${index + 1}] ${sourceTitle}`,
        contentWidth - 6
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      const urlLinesWrapped: string[] = sourceUrl
        ? doc.splitTextToSize(sourceUrl, contentWidth - 6)
        : [];

      const blockHeight =
        titleLinesWrapped.length * 4.5 + urlLinesWrapped.length * 4 + 6;

      ensureSpace(blockHeight + 2);

      // Source box
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.roundedRect(margin, cursorY, contentWidth, blockHeight, 1.5, 1.5, 'FD');

      let textY = cursorY + 5;

      // Source Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      for (const tLine of titleLinesWrapped) {
        doc.text(tLine, margin + 3.5, textY);
        textY += 4.5;
      }

      // Clickable URL
      if (sourceUrl) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(2, 132, 199); // sky-600
        urlLinesWrapped.forEach((uLine, uIdx) => {
          if (uIdx === 0) {
            doc.textWithLink(uLine, margin + 3.5, textY, { url: sourceUrl });
          } else {
            doc.text(uLine, margin + 3.5, textY);
          }
          textY += 4;
        });
      }

      cursorY += blockHeight + 2.5;
    });
    cursorY += 4;
  } else {
    ensureSpace(14);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'Generated without external web grounding source links.',
      margin,
      cursorY
    );
    cursorY += 10;
  }

  // =========================================================================
  // 5. GENERATION PROMPT APPENDIX
  // =========================================================================
  const promptBody = cleanPdfText(image.originalPrompt || image.prompt);
  if (promptBody) {
    drawSectionHeading('GENERATION PROMPT SPECIFICATION');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    const promptLines: string[] = doc.splitTextToSize(promptBody, contentWidth - 8);
    const lineHeight = 4.3;

    // Render across pages cleanly if prompt is long
    let startIdx = 0;
    while (startIdx < promptLines.length) {
      const availableHeight = maxBodyY - cursorY - 6;
      const linesFit = Math.max(1, Math.floor(availableHeight / lineHeight));
      const chunk = promptLines.slice(startIdx, startIdx + linesFit);
      const boxHeight = chunk.length * lineHeight + 6;

      doc.setFillColor(241, 245, 249); // slate-100
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.roundedRect(margin, cursorY, contentWidth, boxHeight, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(51, 65, 85);
      let py = cursorY + 5;
      for (const pLine of chunk) {
        doc.text(pLine, margin + 4, py);
        py += lineHeight;
      }

      cursorY += boxHeight + 4;
      startIdx += chunk.length;

      if (startIdx < promptLines.length) {
        doc.addPage();
        drawContinuationHeader();
        cursorY = 24;
      }
    }
  }

  // =========================================================================
  // 6. RUNNING PAGE FOOTERS ON ALL PAGES
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('InfoGenius Vision — Compiled Visual Research Report', margin, pageHeight - 7);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  // Trigger download with clean filename
  const slug =
    (image.prompt || 'infographic')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'infographic';
  const filename = `${slug}-report.pdf`;

  doc.save(filename);
  return filename;
}
