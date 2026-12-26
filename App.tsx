/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useEffect } from 'react';
import { GeneratedImage, ComplexityLevel, VisualStyle, Language, SearchResultItem } from './types';
import { 
  researchTopicForPrompt, 
  generateInfographicImage, 
  editInfographicImage,
} from './services/geminiService';
import Infographic from './components/Infographic';
import Loading from './components/Loading';
import IntroScreen from './components/IntroScreen';
import SearchResults from './components/SearchResults';
import Chatbot from './components/Chatbot';
import MovingPartsLab from './components/MovingPartsLab';
import { getSampleInfographic } from './utils/sampleInfographic';
import { Search, AlertCircle, History, GraduationCap, Palette, Microscope, Atom, Compass, Globe, Sun, Moon, Sparkles, Copy, Check, Eye, Bot, ExternalLink, Orbit } from 'lucide-react';

const App: React.FC = () => {
  const [showIntro, setShowIntro] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState<'moving-parts' | 'studio'>('moving-parts');
  const [topic, setTopic] = useState('A glass globe with a mixture of elements that when Agitated become a small galaxy');
  const [complexityLevel, setComplexityLevel] = useState<ComplexityLevel>('Expert');
  const [visualStyle, setVisualStyle] = useState<VisualStyle>('Futuristic');
  const [language, setLanguage] = useState<Language>('English');
  
  const [isLoading, setIsLoading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingPromptText, setEditingPromptText] = useState('');
  const [loadingMessage, setLoadingMessage] = useState('');
  const [loadingStep, setLoadingStep] = useState<number>(0);
  const [loadingFacts, setLoadingFacts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const [imageHistory, setImageHistory] = useState<GeneratedImage[]>([]);
  const [currentSearchResults, setCurrentSearchResults] = useState<SearchResultItem[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const handleCopyPrompt = async (e: React.MouseEvent, img: GeneratedImage) => {
    e.stopPropagation();
    const textToCopy = img.originalPrompt || img.prompt;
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
      setCopiedPromptId(img.id);
      setTimeout(() => {
        setCopiedPromptId((prev) => (prev === img.id ? null : prev));
      }, 2000);
    } catch (copyErr) {
      console.error('Failed to copy prompt to clipboard:', copyErr);
    }
  };

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  const handleLoadSample = () => {
    const sample = getSampleInfographic();
    setImageHistory((prev) => [sample, ...prev.filter((i) => i.id !== sample.id)]);
    setLoadingFacts(sample.facts || []);
    setCurrentSearchResults(sample.searchResults || []);
    setTopic(sample.prompt);
    setComplexityLevel(sample.level || 'Expert');
    setVisualStyle(sample.style || 'Futuristic');
    setLanguage(sample.language || 'English');
    setError(null);
    setActiveWorkspace('studio');
  };

  const handleOpenTopicInStudio = (newTopic: string) => {
    setTopic(newTopic);
    setError(null);
    setActiveWorkspace('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isEditing) return;

    if (!topic.trim()) {
      setError("Please enter a topic to visualize.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setLoadingStep(1);
    setLoadingFacts([]);
    setCurrentSearchResults([]);
    setLoadingMessage(`Researching topic with Google Search...`);

    try {
      // Step 1: Research and Construct Grounded Prompt
      const researchResult = await researchTopicForPrompt(topic, complexityLevel, visualStyle, language);
      
      setLoadingFacts(researchResult.facts);
      setCurrentSearchResults(researchResult.searchResults);
      
      setLoadingStep(2);
      setLoadingMessage(`Designing Infographic with Gemini...`);
      
      // Step 2: Image Generation
      const genId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      const { imageBase64, imageId } = await generateInfographicImage(researchResult.imagePrompt, '16:9', genId);
      
      const newImage: GeneratedImage = {
        id: imageId,
        data: imageBase64,
        prompt: topic,
        originalPrompt: researchResult.imagePrompt || topic,
        timestamp: Date.now(),
        level: complexityLevel,
        style: visualStyle,
        language: language,
        facts: researchResult.facts || [],
        searchResults: researchResult.searchResults || [],
      };

      setImageHistory([newImage, ...imageHistory]);
    } catch (err: any) {
      console.error('Error generating infographic:', err);
      setError(err.message || 'The infographic generation service encountered an issue. Please try again.');
    } finally {
      setIsLoading(false);
      setLoadingStep(0);
    }
  };

  const handleEdit = async (editPrompt: string) => {
    if (imageHistory.length === 0 || isEditing || isLoading) return;
    const currentImage = imageHistory[0];
    setIsEditing(true);
    setEditingPromptText(editPrompt);
    setError(null);

    try {
      const newImageId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      const result = await editInfographicImage(
        { id: currentImage.id, data: currentImage.data },
        editPrompt,
        '16:9',
        newImageId
      );

      const newImage: GeneratedImage = {
        id: result.imageId,
        data: result.imageBase64,
        prompt: currentImage.prompt ? `${currentImage.prompt} (Refined: ${editPrompt})` : editPrompt,
        originalPrompt: currentImage.originalPrompt ? `${currentImage.originalPrompt} [Edit: ${editPrompt}]` : editPrompt,
        timestamp: Date.now(),
        level: currentImage.level,
        style: currentImage.style,
        language: currentImage.language,
        facts: currentImage.facts || loadingFacts,
        searchResults: currentImage.searchResults || currentSearchResults,
      };
      setImageHistory([newImage, ...imageHistory]);
    } catch (err: any) {
      console.error('Error modifying infographic:', err);
      setError(err.message || 'Modification failed. Please try a different refinement command.');
    } finally {
      setIsEditing(false);
      setEditingPromptText('');
    }
  };

  const restoreImage = (img: GeneratedImage) => {
    const newHistory = imageHistory.filter(i => i.id !== img.id);
    setImageHistory([img, ...newHistory]);
    if (img.facts) setLoadingFacts(img.facts);
    if (img.searchResults) setCurrentSearchResults(img.searchResults);
  };

  return (
    <>
      {showIntro ? (
        <IntroScreen onComplete={() => setShowIntro(false)} />
      ) : (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-200 font-sans selection:bg-cyan-500 selection:text-white pb-20 relative overflow-x-hidden animate-in fade-in duration-1000 transition-colors">
          
          {/* Background Elements */}
          <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-100 via-slate-50 to-white dark:from-indigo-900 dark:via-slate-950 dark:to-black z-0 transition-colors pointer-events-none"></div>
          <div className="fixed inset-0 opacity-5 dark:opacity-20 z-0 pointer-events-none" style={{
              backgroundImage: `radial-gradient(currentColor 1px, transparent 1px)`,
              backgroundSize: '40px 40px'
          }}></div>

          {/* Navbar */}
          <header className="border-b border-slate-200 dark:border-white/10 sticky top-0 z-50 backdrop-blur-md bg-white/75 dark:bg-slate-950/70 transition-colors">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 md:h-20 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 md:gap-4 group shrink-0">
                <div className="relative scale-90 md:scale-100">
                    <div className="absolute inset-0 bg-cyan-500 blur-lg opacity-20 dark:opacity-40 group-hover:opacity-60 transition-opacity"></div>
                    <div className="bg-white dark:bg-gradient-to-br dark:from-slate-900 dark:to-slate-800 p-2.5 rounded-xl border border-slate-200 dark:border-white/10 relative z-10 shadow-sm dark:shadow-none">
                       <Atom className="w-6 h-6 text-cyan-600 dark:text-cyan-400 animate-[spin_10s_linear_infinite]" />
                    </div>
                </div>
                <div className="flex flex-col">
                    <span className="font-display font-bold text-lg md:text-2xl tracking-tight text-slate-900 dark:text-white leading-tight whitespace-nowrap">
                    InfoGenius <span className="text-cyan-600 dark:text-cyan-400">Vision</span>
                    </span>
                    <span className="text-[8px] md:text-[10px] uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">Visual Knowledge Engine</span>
                </div>
              </div>

              {/* Center Navigation */}
              <nav className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-white/10 shrink-0" aria-label="Workspace navigation">
                <button
                  type="button"
                  onClick={() => setActiveWorkspace('moving-parts')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    activeWorkspace === 'moving-parts'
                      ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm border border-slate-200/80 dark:border-white/10'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <Orbit className="w-3.5 h-3.5 shrink-0" />
                  <span>Moving Parts Lab</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveWorkspace('studio')}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    activeWorkspace === 'studio'
                      ? 'bg-white dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 shadow-sm border border-slate-200/80 dark:border-white/10'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-transparent'
                  }`}
                >
                  <Microscope className="w-3.5 h-3.5 shrink-0" />
                  <span>Infographic Studio</span>
                </button>
              </nav>

              <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 font-semibold text-xs transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                    title="Load sample galaxy globe visual & verified report"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                    <span className="hidden sm:inline">Demo Visual</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsChatOpen(true)}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25 font-semibold text-xs transition-all shadow-sm cursor-pointer whitespace-nowrap shrink-0"
                    title="Open Gemini Multi-Turn Chatbot"
                  >
                    <Bot className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <span className="hidden lg:inline">Gemini Chatbot</span>
                  </button>

                  <button 
                    onClick={() => setIsDarkMode(!isDarkMode)}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors border border-slate-200 dark:border-white/10 shadow-sm cursor-pointer shrink-0"
                    title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
                    aria-label="Toggle dark mode"
                  >
                    {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                  </button>
              </div>
            </div>

            {/* Compact Mobile Navigation Row */}
            <div className="md:hidden border-t border-slate-200/80 dark:border-white/10 px-4 py-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveWorkspace('moving-parts')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  activeWorkspace === 'moving-parts'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Orbit className="w-3.5 h-3.5 shrink-0" />
                <span>Moving Parts Lab</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveWorkspace('studio')}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  activeWorkspace === 'studio'
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Microscope className="w-3.5 h-3.5 shrink-0" />
                <span>Infographic Studio</span>
              </button>
            </div>
          </header>

          <main className="px-3 sm:px-6 py-4 md:py-8 relative z-10">
            {activeWorkspace === 'moving-parts' ? (
              <MovingPartsLab
                isDarkMode={isDarkMode}
                onGenerateInfographic={handleOpenTopicInStudio}
              />
            ) : (
              <>
            
            <div className={`max-w-6xl mx-auto transition-all duration-500 ${imageHistory.length > 0 ? 'mb-4 md:mb-8' : 'min-h-[50vh] md:min-h-[70vh] flex flex-col justify-center'}`}>
              
              {!imageHistory.length && (
                <div className="text-center mb-6 md:mb-14 space-y-4 md:space-y-6 animate-in slide-in-from-bottom-8 duration-700 fade-in">
                  <div className="inline-flex items-center justify-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-amber-600 dark:text-amber-300 text-[10px] md:text-xs font-bold tracking-widest uppercase shadow-sm dark:shadow-[0_0_20px_rgba(251,191,36,0.1)] backdrop-blur-sm">
                    <Compass className="w-3 h-3 md:w-4 md:h-4" /> Explore vast subjects like history, science, biology, and technology
                  </div>
                  <h1 className="text-3xl sm:text-5xl md:text-7xl lg:text-8xl font-display font-bold text-slate-900 dark:text-white tracking-tight leading-tight md:leading-[1.08]">
                    Visualize <br/>
                    <span className="text-cyan-600 dark:text-cyan-400">The Unknown.</span>
                  </h1>
                  <p className="text-sm md:text-2xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto font-light leading-relaxed px-4">
                    Generate accurate diagrams and rich infographics grounded with Google Search.
                  </p>
                </div>
              )}

              {/* Search Form */}
              <form onSubmit={handleGenerate} className={`relative z-20 transition-all duration-300 ${isLoading ? 'opacity-50 pointer-events-none scale-95 blur-sm' : 'scale-100'}`}>
                
                <div className="relative group">
                    <div className="absolute -inset-1 bg-gradient-to-r from-cyan-500 via-purple-500 to-amber-500 rounded-3xl opacity-10 dark:opacity-20 group-hover:opacity-30 dark:group-hover:opacity-40 transition duration-500 blur-xl"></div>
                    
                    <div className="relative bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-slate-200 dark:border-white/10 p-2 rounded-3xl shadow-2xl">
                        
                        {/* Main Input */}
                        <div className="relative flex items-center min-h-[56px] md:min-h-[76px]">
                            <Search className="absolute left-4 md:left-6 w-5 h-5 md:w-6 md:h-6 text-slate-400 group-focus-within:text-cyan-500 transition-colors pointer-events-none" />
                            <input
                                type="text"
                                value={topic}
                                onChange={(e) => setTopic(e.target.value)}
                                placeholder="What do you want to visualize? (e.g., Photosynthesis cycle, Quantum computing, Deep sea hydrothermal vents)..."
                                className="w-full h-14 md:h-20 pl-12 md:pl-16 pr-4 md:pr-6 py-2 bg-transparent border-none outline-none text-base md:text-2xl leading-normal placeholder:text-slate-400 font-medium text-slate-900 dark:text-white"
                            />
                        </div>

                        {/* Controls Bar */}
                        <div className="flex flex-col md:flex-row gap-2 p-2 mt-1">
                        
                        {/* Level Selector */}
                        <div className="flex-1 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-200 dark:border-white/5 px-4 py-3 flex items-center gap-3 hover:border-cyan-500/30 transition-colors relative group/item">
                            <div className="p-2 bg-white dark:bg-slate-800 rounded-lg text-cyan-600 dark:text-cyan-400 shrink-0 shadow-sm">
                                <GraduationCap className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col z-10 w-full min-w-0">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider leading-tight mb-0.5">Audience</label>
                                <select 
                                    value={complexityLevel} 
                                    onChange={(e) => setComplexityLevel(e.target.value as ComplexityLevel)}
                                    className="bg-transparent border-none text-sm md:text-base font-bold leading-normal text-slate-900 dark:text-slate-100 focus:ring-0 focus:outline-none cursor-pointer py-0.5 w-full hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors truncate pr-4 [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100"
                                >
                                    <option value="Elementary">Elementary (Ages 6-10)</option>
                                    <option value="High School">High School</option>
                                    <option value="College">College / Academic</option>
                                    <option value="Expert">Industry Expert / Blueprint</option>
                                </select>
                            </div>
                        </div>

                        {/* Style Selector */}
                        <div className="flex-1 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-200 dark:border-white/5 px-4 py-3 flex items-center gap-3 hover:border-purple-500/30 transition-colors relative group/item">
                             <div className="p-2 bg-white dark:bg-slate-800 rounded-lg text-purple-600 dark:text-purple-400 shrink-0 shadow-sm">
                                <Palette className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col z-10 w-full min-w-0">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider leading-tight mb-0.5">Aesthetic</label>
                                <select 
                                    value={visualStyle} 
                                    onChange={(e) => setVisualStyle(e.target.value as VisualStyle)}
                                    className="bg-transparent border-none text-sm md:text-base font-bold leading-normal text-slate-900 dark:text-slate-100 focus:ring-0 focus:outline-none cursor-pointer py-0.5 w-full hover:text-purple-600 dark:hover:text-purple-300 transition-colors truncate pr-4 [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100"
                                >
                                    <option value="Default">Standard Scientific</option>
                                    <option value="Minimalist">Bauhaus Minimalist</option>
                                    <option value="Realistic">Photorealistic Composite</option>
                                    <option value="Cartoon">Educational Comic</option>
                                    <option value="Vintage">Vintage Lithograph</option>
                                    <option value="Futuristic">Cyberpunk HUD</option>
                                    <option value="3D Render">3D Isometric Render</option>
                                    <option value="Sketch">Da Vinci Notebook Sketch</option>
                                </select>
                            </div>
                        </div>

                         {/* Language Selector */}
                         <div className="flex-1 bg-slate-50 dark:bg-slate-950/50 rounded-2xl border border-slate-200 dark:border-white/5 px-4 py-3 flex items-center gap-3 hover:border-green-500/30 transition-colors relative group/item">
                             <div className="p-2 bg-white dark:bg-slate-800 rounded-lg text-green-600 dark:text-green-400 shrink-0 shadow-sm">
                                <Globe className="w-4 h-4" />
                            </div>
                            <div className="flex flex-col z-10 w-full min-w-0">
                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider leading-tight mb-0.5">Language</label>
                                <select 
                                    value={language} 
                                    onChange={(e) => setLanguage(e.target.value as Language)}
                                    className="bg-transparent border-none text-sm md:text-base font-bold leading-normal text-slate-900 dark:text-slate-100 focus:ring-0 focus:outline-none cursor-pointer py-0.5 w-full hover:text-green-600 dark:hover:text-green-300 transition-colors truncate pr-4 [&>option]:bg-white [&>option]:text-slate-900 dark:[&>option]:bg-slate-900 dark:[&>option]:text-slate-100"
                                >
                                    <option value="English">English</option>
                                    <option value="Spanish">Spanish</option>
                                    <option value="French">French</option>
                                    <option value="German">German</option>
                                    <option value="Mandarin">Mandarin</option>
                                    <option value="Japanese">Japanese</option>
                                    <option value="Hindi">Hindi</option>
                                    <option value="Arabic">Arabic</option>
                                    <option value="Portuguese">Portuguese</option>
                                    <option value="Russian">Russian</option>
                                </select>
                            </div>
                        </div>

                        {/* Generate Button */}
                        <div className="flex flex-col gap-1 w-full md:w-auto">
                            <button
                                type="submit"
                                disabled={isLoading || isEditing}
                                className="w-full md:w-auto h-full bg-cyan-600 hover:bg-cyan-500 text-white px-8 py-4 rounded-2xl font-bold font-display tracking-wide transition-all shadow-[0_0_20px_rgba(6,182,212,0.3)] whitespace-nowrap flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none cursor-pointer"
                            >
                                <Microscope className="w-5 h-5 shrink-0" />
                                <span className="leading-normal">GENERATE</span>
                            </button>
                            <div className="text-center">
                                <span className="text-[9px] text-slate-400 font-medium uppercase tracking-wider opacity-70">16:9 Landscape</span>
                            </div>
                        </div>

                        </div>
                    </div>
                </div>
              </form>
            </div>

            {isLoading && <Loading status={loadingMessage} step={loadingStep} facts={loadingFacts} />}

            {error && (
              <div className="max-w-3xl mx-auto mt-8 p-6 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 rounded-2xl flex flex-col gap-4 text-red-900 dark:text-red-100 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-4 shadow-lg">
                <div className="flex items-start gap-3.5">
                  <AlertCircle className="w-6 h-6 flex-shrink-0 text-red-500 dark:text-red-400 mt-0.5" />
                  <div className="flex-1 space-y-1.5">
                    <h4 className="font-display font-bold text-base text-red-900 dark:text-red-200">
                      {error.includes('billing account has an outstanding balance')
                        ? 'Google Cloud Billing Notice'
                        : 'Generation Notice'}
                    </h4>
                    <p className="text-sm text-red-800 dark:text-red-300 leading-relaxed">
                      {error}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-red-200 dark:border-red-800/40">
                  {error.includes('aistudio.google.com/billing') && (
                    <a
                      href="https://aistudio.google.com/billing"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-xs transition-colors shadow-sm cursor-pointer"
                    >
                      <span>Open AI Studio Billing</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs border border-slate-300 dark:border-white/10 transition-colors shadow-sm cursor-pointer"
                    title="Load pre-synthesized infographic, research notes, and sources to test PDF export, zoom, and chat"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Load Demo Visual &amp; Report</span>
                  </button>
                </div>
              </div>
            )}

            {imageHistory.length > 0 && !isLoading && (
                <>
                    {isEditing && (
                      <div className="max-w-4xl mx-auto mt-6 px-4">
                        <div className="bg-cyan-500/10 border border-cyan-500/30 rounded-2xl p-4 flex items-center justify-between gap-4 text-cyan-800 dark:text-cyan-200 backdrop-blur-md animate-pulse shadow-sm">
                          <div className="flex items-center gap-3">
                            <Atom className="w-5 h-5 text-cyan-600 dark:text-cyan-400 animate-spin" />
                            <div>
                              <p className="text-xs font-bold uppercase tracking-widest text-cyan-600 dark:text-cyan-400">Refining Infographic</p>
                              <p className="text-sm font-medium italic">"{editingPromptText}"</p>
                            </div>
                          </div>
                          <Sparkles className="w-5 h-5 text-cyan-500 animate-bounce" />
                        </div>
                      </div>
                    )}
                    <Infographic 
                        image={imageHistory[0]} 
                        facts={imageHistory[0].facts ?? loadingFacts}
                        searchResults={imageHistory[0].searchResults ?? currentSearchResults}
                        onEdit={handleEdit} 
                        isEditing={isEditing}
                        onOpenChat={() => setIsChatOpen(true)}
                    />
                    <SearchResults 
                        facts={imageHistory[0].facts ?? loadingFacts}
                        results={imageHistory[0].searchResults ?? currentSearchResults}
                        activeImage={imageHistory[0]}
                    />
                </>
            )}

            {imageHistory.length > 1 && (
                <div className="max-w-7xl mx-auto mt-16 md:mt-24 border-t border-slate-200 dark:border-white/10 pt-12 transition-colors">
                    <div className="flex items-center justify-between mb-8">
                      <h3 className="text-xs font-bold text-slate-500 uppercase tracking-[0.2em] flex items-center gap-3">
                          <History className="w-4 h-4 text-cyan-500" />
                          Session Archives ({imageHistory.length - 1})
                      </h3>
                      <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">
                        Click an item to view or copy its generation prompt
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                        {imageHistory.slice(1).map((img) => (
                            <div 
                                key={img.id} 
                                className="group relative flex flex-col rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 hover:border-cyan-500/50 transition-all duration-300 shadow-md hover:shadow-xl bg-white dark:bg-slate-900/60 backdrop-blur-sm"
                            >
                                {/* Thumbnail Image - click to restore */}
                                <div 
                                    onClick={() => restoreImage(img)}
                                    className="relative cursor-pointer aspect-video overflow-hidden bg-slate-950/20"
                                    title="Click to restore this visual to the main view"
                                >
                                    <img 
                                      src={img.data} 
                                      alt={img.prompt} 
                                      className="w-full h-full object-cover opacity-90 dark:opacity-75 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500" 
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent pointer-events-none" />
                                    
                                    <div className="absolute bottom-2.5 left-3 right-3 pointer-events-none">
                                        <p className="text-xs text-white font-bold truncate font-display drop-shadow-sm mb-1">{img.prompt}</p>
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            {img.level && (
                                              <span className="text-[9px] text-cyan-200 uppercase font-bold tracking-wide px-2 py-0.5 rounded-full bg-cyan-950/80 border border-cyan-400/30">
                                                {img.level}
                                              </span>
                                            )}
                                            {img.style && (
                                              <span className="text-[9px] text-purple-200 uppercase font-bold tracking-wide px-2 py-0.5 rounded-full bg-purple-950/80 border border-purple-400/30">
                                                {img.style}
                                              </span>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Action bar next to / below the item */}
                                <div className="p-2.5 px-3 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-white/5 bg-slate-50/90 dark:bg-slate-900/90">
                                    <button
                                        type="button"
                                        onClick={() => restoreImage(img)}
                                        className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                                        title="Restore this visual to the main display"
                                    >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>View</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={(e) => handleCopyPrompt(e, img)}
                                        className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                                          copiedPromptId === img.id
                                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/40 shadow-sm'
                                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-cyan-500/10 hover:text-cyan-600 dark:hover:text-cyan-400 border border-slate-200 dark:border-white/10 hover:border-cyan-500/30 shadow-sm'
                                        }`}
                                        title="Copy the original text prompt used to generate this infographic to clipboard"
                                    >
                                        {copiedPromptId === img.id ? (
                                          <>
                                            <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                            <span className="font-semibold text-[11px] whitespace-nowrap">Copied!</span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3.5 h-3.5 shrink-0" />
                                            <span className="font-semibold text-[11px] whitespace-nowrap">Copy Prompt</span>
                                          </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

              </>
            )}
          </main>
        </div>
      )}

      {/* Floating Gemini Chatbot Toggle */}
      {!isChatOpen && (
        <button
          type="button"
          onClick={() => setIsChatOpen(true)}
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white shadow-xl shadow-cyan-600/30 hover:scale-105 active:scale-95 transition-all cursor-pointer group border border-white/20"
          title="Open Gemini Chatbot"
          aria-label="Open Gemini Chatbot"
        >
          <div className="relative flex items-center justify-center">
            <Bot className="w-5 h-5 group-hover:rotate-12 transition-transform" />
            <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <span className="font-display font-semibold text-xs sm:text-sm tracking-wide">
            Gemini Chatbot
          </span>
        </button>
      )}

      {/* Multi-Turn Gemini Chatbot Modal / Drawer */}
      <Chatbot
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        activeImage={imageHistory[0] || null}
        onUseTopic={(newTopic) => {
          handleOpenTopicInStudio(newTopic);
        }}
      />
    </>
  );
};

export default App;
