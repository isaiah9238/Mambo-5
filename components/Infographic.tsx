/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState } from 'react';
import { GeneratedImage, SearchResultItem } from '../types';
import { exportInfographicReportPdf } from '../utils/pdfExport';
import { Download, Sparkles, Edit3, Maximize2, X, ZoomIn, ZoomOut, RefreshCcw, Copy, Check, Share2, Bot, FileText } from 'lucide-react';

interface InfographicProps {
  image: GeneratedImage;
  facts?: string[];
  searchResults?: SearchResultItem[];
  onEdit: (prompt: string) => void;
  isEditing: boolean;
  onOpenChat?: () => void;
}

const Infographic: React.FC<InfographicProps> = ({ image, facts, searchResults, onEdit, isEditing, onOpenChat }) => {
  const [editPrompt, setEditPrompt] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [shareStatus, setShareStatus] = useState<'idle' | 'sharing' | 'copied' | 'shared'>('idle');
  const [shareFeedback, setShareFeedback] = useState<string>('');

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback
    }

    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      const success = document.execCommand('copy');
      textArea.remove();
      return success;
    } catch {
      return false;
    }
  };

  const handleShare = async () => {
    if (shareStatus === 'sharing') return;
    setShareStatus('sharing');

    // Register / warm image in server cache so direct link works reliably
    fetch('/api/cache-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: image.id, imageBase64: image.data }),
    }).catch(() => {});

    const imageUrl = `${window.location.origin}/api/image/${image.id}.png`;
    const shareTitle = `Infographic: ${image.prompt}`;
    const shareText = `Check out this infographic on "${image.prompt}":`;

    // 1. Check if Web Share API is available
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        // Attempt file sharing if supported by browser/platform (mobile, modern desktop)
        let fileToShare: File | null = null;
        try {
          const res = await fetch(image.data);
          const blob = await res.blob();
          const cleanName = (image.prompt || 'infographic')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 40) || 'infographic';
          fileToShare = new File([blob], `${cleanName}.png`, { type: 'image/png' });
        } catch {
          // File creation optional
        }

        if (fileToShare && navigator.canShare && navigator.canShare({ files: [fileToShare] })) {
          await navigator.share({
            title: shareTitle,
            text: shareText,
            files: [fileToShare],
          });
          setShareStatus('shared');
          setShareFeedback('Shared successfully!');
          setTimeout(() => {
            setShareStatus('idle');
            setShareFeedback('');
          }, 2500);
          return;
        }

        // Standard Web Share with image URL and descriptive text
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: imageUrl,
        });
        setShareStatus('shared');
        setShareFeedback('Shared successfully!');
        setTimeout(() => {
          setShareStatus('idle');
          setShareFeedback('');
        }, 2500);
        return;
      } catch (err: any) {
        // If user cancelled the native share prompt, exit gracefully
        if (err?.name === 'AbortError') {
          setShareStatus('idle');
          return;
        }
        console.warn('Web Share was not permitted or encountered an error; falling back to copying link:', err);
      }
    }

    // 2. Fallback: Copy direct image link to clipboard
    const copied = await copyTextToClipboard(imageUrl);
    if (copied) {
      setShareStatus('copied');
      setShareFeedback('Image link copied to clipboard!');
      setTimeout(() => {
        setShareStatus('idle');
        setShareFeedback('');
      }, 3000);
    } else {
      setShareStatus('idle');
      setShareFeedback('');
    }
  };

  const handleDownloadPNG = async () => {
    if (isDownloading) return;
    setIsDownloading(true);

    try {
      // Create a clean filename from the prompt/topic
      const sanitizedName = (image.prompt || 'infographic')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 50) || 'infographic';
      const filename = `${sanitizedName}-${image.id.slice(-6)}.png`;

      // Convert image to a genuine PNG blob via an offscreen HTML5 canvas
      const img = new window.Image();
      img.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image for PNG export'));
        img.src = image.data;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not get 2D canvas context');
      
      ctx.drawImage(img, 0, 0);

      canvas.toBlob((blob) => {
        if (!blob) {
          // Fallback to canvas dataURL if toBlob fails
          const pngDataUrl = canvas.toDataURL('image/png');
          const link = document.createElement('a');
          link.href = pngDataUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setIsDownloading(false);
          return;
        }

        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
        setIsDownloading(false);
      }, 'image/png');
    } catch (err) {
      console.warn('Canvas PNG export encountered an error, falling back to direct anchor download:', err);
      // Fallback: direct download using existing data URL
      const link = document.createElement('a');
      link.href = image.data;
      link.download = `infographic-${image.id}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setIsDownloading(false);
    }
  };

  const handleExportPDF = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await exportInfographicReportPdf({
        image,
        facts,
        searchResults,
      });
      setShareFeedback('PDF report downloaded!');
      setTimeout(() => {
        setShareFeedback('');
      }, 3000);
    } catch (err) {
      console.error('Failed to export PDF report:', err);
      setShareFeedback('Could not export PDF. Please try again.');
      setTimeout(() => {
        setShareFeedback('');
      }, 3000);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleCopyPrompt = async () => {
    const textToCopy = image.originalPrompt || image.prompt;
    if (!textToCopy) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = textToCopy;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand('copy');
        textArea.remove();
      }
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch (err) {
      console.error('Failed to copy prompt:', err);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPrompt.trim()) return;
    onEdit(editPrompt);
    setEditPrompt('');
  };

  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 0.5, 4));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 0.5, 0.5));
  const handleResetZoom = () => setZoomLevel(1);

  const handleCloseFullscreen = () => {
    setIsFullscreen(false);
    setZoomLevel(1);
  }

  return (
    <div className="flex flex-col items-center w-full max-w-6xl mx-auto animate-in fade-in zoom-in duration-700 mt-8">
      
      {/* Stage Header / Quick Controls Bar */}
      <div className="w-full flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
            Infographic
          </span>
          {image.level && (
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium hidden sm:inline-block">
              {image.level} {image.style && image.style !== 'Default' ? `• ${image.style}` : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {onOpenChat && (
            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-sm"
              title="Discuss or analyze this infographic with Gemini Chatbot"
            >
              <Bot className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span className="hidden sm:inline">Ask Chatbot</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleShare}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-sm ${
              shareStatus === 'copied' || shareStatus === 'shared'
                ? 'bg-emerald-600 text-white shadow-emerald-600/20'
                : 'bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10'
            }`}
            title="Share infographic via Web Share or copy direct image link"
          >
            {shareStatus === 'copied' || shareStatus === 'shared' ? (
              <>
                <Check className="w-4 h-4 text-white" />
                <span>{shareStatus === 'copied' ? 'Link Copied!' : 'Shared!'}</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                <span>{shareStatus === 'sharing' ? 'Sharing...' : 'Share'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleExportPDF}
            disabled={isExportingPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            title="Export infographic alongside research notes and sources as a formatted PDF report"
          >
            <FileText className={`w-4 h-4 ${isExportingPdf ? 'animate-pulse' : ''}`} />
            <span>{isExportingPdf ? 'Exporting PDF...' : 'Export PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPNG}
            disabled={isDownloading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs sm:text-sm font-semibold shadow-md shadow-cyan-600/20 hover:shadow-cyan-600/30 transition-all cursor-pointer disabled:opacity-50"
            title="Download image as PNG file"
          >
            <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
            <span>{isDownloading ? 'Saving PNG...' : 'Download PNG'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 text-xs sm:text-sm font-medium shadow-sm transition-all cursor-pointer"
            title="Open in fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
            <span className="hidden sm:inline">Fullscreen</span>
          </button>
        </div>
      </div>

      {/* Image Container */}
      <div className="relative group w-full bg-slate-100 dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700/50">
        {/* Decorative Corner Markers */}
        <div className="absolute top-0 left-0 w-16 h-16 border-t-2 border-l-2 border-cyan-500/30 rounded-tl-2xl z-20 pointer-events-none"></div>
        <div className="absolute top-0 right-0 w-16 h-16 border-t-2 border-r-2 border-cyan-500/30 rounded-tr-2xl z-20 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-16 h-16 border-b-2 border-l-2 border-cyan-500/30 rounded-bl-2xl z-20 pointer-events-none"></div>
        <div className="absolute bottom-0 right-0 w-16 h-16 border-b-2 border-r-2 border-cyan-500/30 rounded-br-2xl z-20 pointer-events-none"></div>

        <img 
          src={image.data} 
          alt={image.prompt} 
          onClick={() => setIsFullscreen(true)}
          className="w-full h-auto object-contain max-h-[80vh] bg-checkered relative z-10 cursor-zoom-in"
        />
        
        {/* Floating Actions on Top Right of Image */}
        <div className="absolute top-4 right-4 flex items-center gap-2 z-30">
          <button 
            type="button"
            onClick={handleShare}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl backdrop-blur-md text-xs font-semibold shadow-xl border border-white/15 transition-all cursor-pointer ${
              shareStatus === 'copied' || shareStatus === 'shared'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-900/80 hover:bg-slate-800 text-white'
            }`}
            title="Share or copy direct image link"
          >
            {shareStatus === 'copied' || shareStatus === 'shared' ? (
              <>
                <Check className="w-4 h-4" />
                <span>{shareStatus === 'copied' ? 'Link Copied!' : 'Shared!'}</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">Share</span>
              </>
            )}
          </button>
          <button 
            type="button"
            onClick={handleDownloadPNG}
            disabled={isDownloading}
            className="flex items-center gap-2 bg-slate-900/80 hover:bg-cyan-600 text-white px-3.5 py-2 rounded-xl backdrop-blur-md text-xs font-semibold shadow-xl border border-white/15 transition-all cursor-pointer disabled:opacity-50"
            title="Download image as PNG file"
          >
            <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
            <span>{isDownloading ? 'Saving...' : 'Download PNG'}</span>
          </button>
          <button 
            type="button"
            onClick={() => setIsFullscreen(true)}
            className="p-2 bg-slate-900/80 hover:bg-slate-800 text-white rounded-xl backdrop-blur-md shadow-xl border border-white/15 transition-all cursor-pointer"
            title="Fullscreen View"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Edit Bar */}
      <div className="w-full max-w-3xl -mt-6 sm:-mt-8 relative z-40 px-4">
        <div className="bg-white/90 dark:bg-slate-800/80 backdrop-blur-xl p-3 sm:p-2 sm:pr-3 rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row gap-2 items-center ring-1 ring-black/5 dark:ring-white/5">
            <div className="pl-4 text-cyan-600 dark:text-cyan-400 hidden sm:block">
                <Edit3 className="w-5 h-5" />
            </div>
            <form onSubmit={handleSubmit} className="flex-1 w-full flex flex-col sm:flex-row gap-2">
                <input
                    type="text"
                    value={editPrompt}
                    onChange={(e) => setEditPrompt(e.target.value)}
                    placeholder="Refine the visual (e.g., 'Make the background stars')..."
                    className="flex-1 bg-slate-50 dark:bg-slate-950/50 sm:bg-transparent border border-slate-200 dark:border-white/5 sm:border-none rounded-xl sm:rounded-none focus:ring-0 text-slate-900 dark:text-white placeholder:text-slate-400 px-4 py-3 sm:px-2 sm:py-2 font-medium text-base"
                    disabled={isEditing}
                />
                {/* Wrapped button in div to allow tooltip on disabled state */}
                <div className="w-full sm:w-auto" title={!editPrompt.trim() ? "Please enter a prompt to enhance" : "Enhance image"}>
                    <button
                        type="submit"
                        disabled={isEditing || !editPrompt.trim()}
                        className={`w-full sm:w-auto px-5 py-3 sm:py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
                            isEditing || !editPrompt.trim() 
                            ? 'bg-slate-200 dark:bg-slate-700/50 text-slate-400 dark:text-slate-500 cursor-not-allowed' 
                            : 'bg-cyan-600 text-white hover:bg-cyan-500 shadow-lg shadow-cyan-500/20'
                        }`}
                    >
                        {isEditing ? (
                            <span className="animate-spin w-5 h-5 block border-2 border-white/30 border-t-white rounded-full"></span>
                        ) : (
                            <>
                                <span>Enhance</span>
                                <Sparkles className="w-4 h-4" />
                            </>
                        )}
                    </button>
                </div>
            </form>
        </div>
      </div>
      
      <div className="mt-8 flex items-center justify-center gap-3 px-4 max-w-2xl mx-auto flex-wrap">
        <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate max-w-md opacity-75">
            PROMPT: {image.prompt}
        </p>
        <button
          type="button"
          onClick={handleShare}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer shadow-sm ${
            shareStatus === 'copied' || shareStatus === 'shared'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
              : 'bg-white/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-cyan-600 dark:hover:text-cyan-400 border border-slate-200 dark:border-white/10 hover:border-cyan-500/30'
          }`}
          title="Share infographic or copy direct image link"
        >
          {shareStatus === 'copied' || shareStatus === 'shared' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span>{shareStatus === 'copied' ? 'Link Copied!' : 'Shared!'}</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleExportPDF}
          disabled={isExportingPdf}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
          title="Export infographic, research notes, and sources as a formatted PDF report"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{isExportingPdf ? 'Exporting PDF...' : 'Export PDF'}</span>
        </button>

        <button
          type="button"
          onClick={handleDownloadPNG}
          disabled={isDownloading}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-semibold bg-cyan-600/10 hover:bg-cyan-600/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30 transition-all cursor-pointer disabled:opacity-50 shadow-sm"
          title="Download infographic as PNG"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isDownloading ? 'Saving PNG...' : 'Download PNG'}</span>
        </button>
        <button
          type="button"
          onClick={handleCopyPrompt}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
            copiedPrompt
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-sm'
              : 'bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 border border-slate-200 dark:border-white/10 hover:border-cyan-500/30 shadow-sm'
          }`}
          title="Copy the original text prompt used to generate this infographic"
        >
          {copiedPrompt ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="font-semibold">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span className="font-semibold">Copy Prompt</span>
            </>
          )}
        </button>
      </div>

      {/* Fullscreen Modal */}
      {isFullscreen && (
        <div className="fixed inset-0 z-[100] bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur-xl flex flex-col animate-in fade-in duration-300">
            {/* Toolbar */}
            <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-50 pointer-events-none">
                <div className="flex gap-2 pointer-events-auto bg-white/10 backdrop-blur-md p-1 rounded-lg border border-black/5 dark:border-white/10">
                    <button onClick={handleZoomOut} className="p-2 hover:bg-black/10 dark:hover:bg-white/10 rounded-md text-slate-800 dark:text-slate-200 transition-colors" title="Zoom Out">
                        <ZoomOut className="w-5 h-5" />
                    </button>
                    <button onClick={handleResetZoom} className="p-2 hover:bg-black/10 dark:hover:bg-white/10 rounded-md text-slate-800 dark:text-slate-200 transition-colors" title="Reset Zoom">
                        <span className="text-xs font-bold">{Math.round(zoomLevel * 100)}%</span>
                    </button>
                    <button onClick={handleZoomIn} className="p-2 hover:bg-black/10 dark:hover:bg-white/10 rounded-md text-slate-800 dark:text-slate-200 transition-colors" title="Zoom In">
                        <ZoomIn className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex items-center gap-2 pointer-events-auto">
                    <button
                        type="button"
                        onClick={handleShare}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-lg transition-colors cursor-pointer ${
                          shareStatus === 'copied' || shareStatus === 'shared'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 hover:bg-slate-700 text-white border border-white/10'
                        }`}
                        title="Share image or copy direct link"
                    >
                        {shareStatus === 'copied' || shareStatus === 'shared' ? (
                          <>
                            <Check className="w-4 h-4 text-white" />
                            <span>{shareStatus === 'copied' ? 'Link Copied!' : 'Shared!'}</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="w-4 h-4" />
                            <span>Share</span>
                          </>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={handleExportPDF}
                        disabled={isExportingPdf}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold shadow-lg transition-colors cursor-pointer disabled:opacity-50"
                        title="Export full report as PDF"
                    >
                        <FileText className="w-4 h-4" />
                        <span>{isExportingPdf ? 'Exporting...' : 'Export PDF'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadPNG}
                        disabled={isDownloading}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs sm:text-sm font-semibold shadow-lg transition-colors cursor-pointer disabled:opacity-50"
                        title="Download as PNG"
                    >
                        <Download className="w-4 h-4" />
                        <span>{isDownloading ? 'Saving PNG...' : 'Download PNG'}</span>
                    </button>
                    <button 
                        onClick={handleCloseFullscreen}
                        className="p-2.5 bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white rounded-full hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors shadow-lg"
                        title="Close Fullscreen"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8">
                <img 
                    src={image.data} 
                    alt={image.prompt} 
                    style={{ 
                        transform: `scale(${zoomLevel})`,
                        transition: 'transform 0.2s ease-out'
                    }}
                    className="max-w-full max-h-full object-contain shadow-2xl rounded-lg origin-center"
                />
            </div>
        </div>
      )}

      {/* Floating Feedback Toast */}
      {shareFeedback && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[150] bg-slate-900/95 dark:bg-slate-800/95 text-white px-4 py-2 rounded-full text-xs font-semibold shadow-2xl border border-white/15 flex items-center gap-2 animate-in fade-in slide-in-from-top-3 duration-200 pointer-events-none">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{shareFeedback}</span>
        </div>
      )}
    </div>
  );
};

export default Infographic;