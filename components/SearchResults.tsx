/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState } from 'react';
import { GeneratedImage, SearchResultItem } from '../types';
import { exportInfographicReportPdf } from '../utils/pdfExport';
import { ExternalLink, BookOpen, Link as LinkIcon, FileText, Sparkles, Check } from 'lucide-react';

interface SearchResultsProps {
  results: SearchResultItem[];
  facts?: string[];
  activeImage?: GeneratedImage;
}

const SearchResults: React.FC<SearchResultsProps> = ({ results, facts = [], activeImage }) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportedJustNow, setExportedJustNow] = useState(false);

  const hasFacts = Array.isArray(facts) && facts.length > 0;
  const hasResults = Array.isArray(results) && results.length > 0;

  if (!hasFacts && !hasResults) return null;

  const handleExportReport = async () => {
    if (!activeImage || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await exportInfographicReportPdf({
        image: activeImage,
        facts,
        searchResults: results,
      });
      setExportedJustNow(true);
      setTimeout(() => setExportedJustNow(false), 2500);
    } catch (err) {
      console.error('Failed to export PDF report:', err);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto mt-12 animate-in fade-in slide-in-from-bottom-8 duration-1000 space-y-10">
      {/* Research Notes & Key Findings */}
      {hasFacts && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5 border-t border-slate-200 dark:border-white/10 pt-8 transition-colors">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-white/10 text-indigo-600 dark:text-indigo-400 shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-600 dark:text-slate-300 uppercase tracking-[0.2em]">
                  Research Notes &amp; Findings
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verified key insights compiled during topic research
                </p>
              </div>
            </div>

            {activeImage && (
              <button
                type="button"
                onClick={handleExportReport}
                disabled={isExportingPdf}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-sm ${
                  exportedJustNow
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20'
                } disabled:opacity-50`}
                title="Compile infographic, research notes, and sources into a formatted PDF report"
              >
                {exportedJustNow ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>PDF Report Saved!</span>
                  </>
                ) : (
                  <>
                    <FileText className={`w-4 h-4 ${isExportingPdf ? 'animate-pulse' : ''}`} />
                    <span>{isExportingPdf ? 'Compiling PDF...' : 'Export Full Report (PDF)'}</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {facts.map((fact, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3.5 p-4 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 rounded-xl shadow-sm"
              >
                <span className="shrink-0 w-7 h-7 rounded-lg bg-indigo-500/10 dark:bg-indigo-500/20 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 font-mono text-xs font-bold flex items-center justify-center">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {fact}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Research Sources */}
      {hasResults && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 border-t border-slate-200 dark:border-white/10 pt-8 transition-colors">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-white/10 text-cyan-600 dark:text-cyan-400 shadow-sm">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-[0.2em]">
                Research Sources
              </h3>
            </div>

            {!hasFacts && activeImage && (
              <button
                type="button"
                onClick={handleExportReport}
                disabled={isExportingPdf}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-sm ${
                  exportedJustNow
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20'
                } disabled:opacity-50`}
                title="Compile infographic and sources into a formatted PDF report"
              >
                {exportedJustNow ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>PDF Report Saved!</span>
                  </>
                ) : (
                  <>
                    <FileText className={`w-4 h-4 ${isExportingPdf ? 'animate-pulse' : ''}`} />
                    <span>{isExportingPdf ? 'Compiling PDF...' : 'Export Full Report (PDF)'}</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map((result, index) => (
              <a
                key={index}
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex flex-col p-5 bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-white/5 rounded-xl hover:border-cyan-500/30 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all duration-300 overflow-hidden shadow-sm hover:shadow-md"
              >
                <div className="absolute top-0 left-0 w-1 h-full bg-cyan-500/0 group-hover:bg-cyan-500/50 transition-all duration-300"></div>

                <div className="flex items-start justify-between gap-3 mb-3">
                  <h4 className="font-display font-bold text-slate-800 dark:text-slate-200 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors line-clamp-2 leading-tight text-sm">
                    {result.title}
                  </h4>
                  <ExternalLink className="w-3.5 h-3.5 text-slate-400 dark:text-slate-600 group-hover:text-cyan-600 dark:group-hover:text-cyan-400 flex-shrink-0 transition-colors mt-0.5" />
                </div>

                <div className="mt-auto flex items-center gap-2 text-[10px] text-slate-500 font-mono">
                  <LinkIcon className="w-3 h-3" />
                  <span className="truncate max-w-full opacity-70 group-hover:opacity-100 transition-opacity uppercase tracking-wider">
                    {(() => {
                      try {
                        return new URL(result.url).hostname.replace('www.', '');
                      } catch {
                        return 'External Source';
                      }
                    })()}
                  </span>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default SearchResults;