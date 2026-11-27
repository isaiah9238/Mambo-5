/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useRef, useEffect } from 'react';
import { 
  X, Send, Bot, User, Sparkles, Trash2, Copy, Check, 
  Settings2, ChevronDown, ChevronUp, ArrowRight, Zap, 
  Brain, Compass, RefreshCw, AlertCircle, MessageSquare
} from 'lucide-react';
import { ChatMessage, ChatModelKey, ChatRoleKey, ChatRolePreset, GeneratedImage } from '../types';
import { sendChatMessage } from '../services/geminiService';

const ROLE_PRESETS: ChatRolePreset[] = [
  {
    id: 'architect',
    title: 'Visual Knowledge Architect',
    subtitle: 'General Tasks • Balanced reasoning & visual breakdowns',
    badge: 'General',
    recommendedModel: 'gemini-4-hydrogen',
    systemInstruction: 
      'You are the Visual Knowledge Architect for InfoGenius. Your purpose is to help users break down complex concepts (scientific, historical, technical, or philosophical) into clear visual hierarchies, diagram structures, infographics, and intuitive metaphors. Whenever appropriate, suggest structured visual sections, color schemes, and concrete infographic prompts that can be visualized.',
    suggestedStarters: [
      'Propose an infographic layout for the Human Immune System',
      'How would you visually explain the Greenhouse Effect to high schoolers?',
      'Suggest 3 visual metaphors for explaining Blockchain technology'
    ]
  },
  {
    id: 'scientist',
    title: 'Deep STEM Research Scientist',
    subtitle: 'Complex Tasks • Rigorous reasoning & empirical detail',
    badge: 'Complex',
    recommendedModel: 'gemini-4-argon',
    systemInstruction: 
      'You are a senior STEM Research Scientist and Theoretical Analyst. You specialize in complex reasoning, intricate physical mechanisms, nanoscale phenomena, biochemical reaction cascades, mathematical proofs, and advanced computer systems. Provide thorough, step-by-step technical explanations with empirical precision and deep causal analysis.',
    suggestedStarters: [
      'Explain the quantum mechanical mechanism behind semiconductor band gaps',
      'Detail the molecular steps of CRISPR-Cas9 genome editing',
      'Compare Landauer thermodynamic limits with biological synaptic energy efficiency'
    ]
  },
  {
    id: 'ideator',
    title: 'Rapid Creative Ideator',
    subtitle: 'Fast Tasks • Quick brainstorming & snappy prompts',
    badge: 'Fast',
    recommendedModel: 'gemini-3.1-flash-lite',
    systemInstruction: 
      'You are a rapid-fire creative ideator and visual prompt designer. You provide instant, punchy, imaginative concepts, visual angles, artistic style recommendations, and concise infographic topic prompts with lightning-fast turnaround.',
    suggestedStarters: [
      'Give me 5 catchy infographic topic ideas for Renewable Energy',
      'What are 3 vibrant visual styles for a Deep Sea biology chart?',
      'Quick prompt: how to visualize the scale of the Solar System'
    ]
  },
  {
    id: 'custom',
    title: 'Custom Persona',
    subtitle: 'Define your own role and custom system instruction',
    badge: 'Custom',
    recommendedModel: 'gemini-4-hydrogen',
    systemInstruction: 
      'You are a helpful and knowledgeable AI assistant for InfoGenius, ready to assist with any topic or inquiry.',
    suggestedStarters: [
      'Help me plan my research for an upcoming technical presentation',
      'What are the most effective principles for data visualization?',
      'Summarize key historical milestones of Artificial Intelligence'
    ]
  }
];

interface ChatbotProps {
  isOpen: boolean;
  onClose: () => void;
  onUseTopic?: (topic: string) => void;
  activeImage?: GeneratedImage | null;
}

const STORAGE_KEY = 'infogenius_chat_history_v1';
const ROLE_STORAGE_KEY = 'infogenius_chat_role_v1';

export const Chatbot: React.FC<ChatbotProps> = ({ 
  isOpen, 
  onClose, 
  onUseTopic,
  activeImage 
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'welcome',
        role: 'model',
        content: "👋 Hello! I am your **Gemini Assistant**. I can help research topics, break down complex scientific concepts, or craft visual infographic ideas. Choose a role or model mode below and let's explore!",
        timestamp: Date.now(),
        modelUsed: 'gemini-4-hydrogen'
      }
    ];
  });

  const [selectedRoleKey, setSelectedRoleKey] = useState<ChatRoleKey>(() => {
    try {
      const saved = localStorage.getItem(ROLE_STORAGE_KEY);
      if (saved && ['architect', 'scientist', 'ideator', 'custom'].includes(saved)) {
        return saved as ChatRoleKey;
      }
    } catch {
      // ignore
    }
    return 'architect';
  });

  const activePreset = ROLE_PRESETS.find(p => p.id === selectedRoleKey) || ROLE_PRESETS[0];

  const [selectedModel, setSelectedModel] = useState<ChatModelKey>(activePreset.recommendedModel);
  const [customSystemInstruction, setCustomSystemInstruction] = useState<string>(activePreset.systemInstruction);
  const [showRoleConfig, setShowRoleConfig] = useState(false);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Save messages to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch {
      // ignore quota
    }
  }, [messages]);

  // Save role to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(ROLE_STORAGE_KEY, selectedRoleKey);
    } catch {
      // ignore
    }
  }, [selectedRoleKey]);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages]);

  const handleRoleChange = (roleKey: ChatRoleKey) => {
    setSelectedRoleKey(roleKey);
    const preset = ROLE_PRESETS.find(p => p.id === roleKey) || ROLE_PRESETS[0];
    setSelectedModel(preset.recommendedModel);
    setCustomSystemInstruction(preset.systemInstruction);
  };

  const handleClearHistory = () => {
    const defaultMsg: ChatMessage = {
      id: `${Date.now()}-intro`,
      role: 'model',
      content: `Conversation reset. Now acting as **${activePreset.title}** using **${selectedModel}**. How can I help you today?`,
      timestamp: Date.now(),
      modelUsed: selectedModel
    };
    setMessages([defaultMsg]);
    setError(null);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.left = '-999999px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      }
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.warn('Copy failed:', err);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const messageContent = (textToSend || inputMessage).trim();
    if (!messageContent || isLoading) return;

    setError(null);
    setInputMessage('');

    const userMessage: ChatMessage = {
      id: `${Date.now()}-user`,
      role: 'user',
      content: messageContent,
      timestamp: Date.now()
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      // Build history for multi-turn chat
      // We pass the full previous messages formatted as { role, content }
      const historyPayload = newMessages.slice(0, -1).map(m => ({
        role: m.role,
        content: m.content
      }));

      const result = await sendChatMessage(
        messageContent,
        historyPayload,
        selectedModel,
        customSystemInstruction
      );

      const botMessage: ChatMessage = {
        id: `${Date.now()}-model`,
        role: 'model',
        content: result.reply || 'I processed your request, but received an empty response.',
        timestamp: Date.now(),
        modelUsed: result.modelUsed || selectedModel
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (err: any) {
      console.error('Chat error:', err);
      setError(err?.message || 'Failed to receive a response from Gemini.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Helper to render markdown-like text smoothly
  const renderFormattedText = (content: string) => {
    // Split by paragraphs
    const paragraphs = content.split('\n');

    return paragraphs.map((para, pIdx) => {
      if (!para.trim()) {
        return <div key={pIdx} className="h-2" />;
      }

      // Check for markdown headers (e.g. ### or ##)
      if (para.startsWith('### ')) {
        return (
          <h4 key={pIdx} className="text-sm font-bold text-slate-900 dark:text-white mt-2 mb-1">
            {para.replace('### ', '')}
          </h4>
        );
      }
      if (para.startsWith('## ')) {
        return (
          <h3 key={pIdx} className="text-base font-bold text-slate-900 dark:text-white mt-3 mb-1">
            {para.replace('## ', '')}
          </h3>
        );
      }
      if (para.startsWith('# ')) {
        return (
          <h2 key={pIdx} className="text-lg font-bold text-slate-900 dark:text-white mt-3 mb-1">
            {para.replace('# ', '')}
          </h2>
        );
      }

      // Bullet points
      const isBullet = para.trim().startsWith('* ') || para.trim().startsWith('- ') || /^\d+\.\s/.test(para.trim());
      const cleanPara = isBullet ? para.trim().replace(/^(\*|-|\d+\.)\s+/, '') : para;

      // Bold formatting parser
      const parts = cleanPara.split(/(\*\*.*?\*\*)/g);
      const renderedParts = parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={idx} className="font-semibold text-slate-900 dark:text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return part;
      });

      if (isBullet) {
        return (
          <div key={pIdx} className="flex items-start gap-2 my-1 pl-2">
            <span className="text-cyan-500 font-bold leading-relaxed">•</span>
            <span className="flex-1 leading-relaxed">{renderedParts}</span>
          </div>
        );
      }

      return (
        <p key={pIdx} className="leading-relaxed mb-1.5 last:mb-0">
          {renderedParts}
        </p>
      );
    });
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-300"
      onClick={onClose}
    >
      <div 
        className="w-full sm:w-[540px] md:w-[600px] h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-white/10 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-cyan-600/20">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white leading-none">
                  Gemini Chatbot
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                  {selectedModel.replace('gemini-', '')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[260px] sm:max-w-xs mt-0.5">
                {activePreset.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowRoleConfig(!showRoleConfig)}
              className={`p-2 rounded-xl transition-all cursor-pointer ${
                showRoleConfig 
                  ? 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400' 
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Configure Role, System Instruction & Model"
            >
              <Settings2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleClearHistory}
              className="p-2 rounded-xl text-slate-500 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all cursor-pointer"
              title="Clear conversation history"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer ml-1"
              title="Close chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Expandable Role & Model Config Panel */}
        {showRoleConfig && (
          <div className="p-4 bg-slate-100 dark:bg-slate-950/70 border-b border-slate-200 dark:border-white/10 space-y-3.5 animate-in slide-in-from-top-2 duration-200">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 text-cyan-500" />
                  Chatbot Role & Persona
                </label>
                <span className="text-[10px] text-slate-500 font-mono">System Instruction</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ROLE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleRoleChange(preset.id)}
                    className={`p-2.5 rounded-xl text-left transition-all border cursor-pointer ${
                      selectedRoleKey === preset.id
                        ? 'bg-white dark:bg-slate-800 border-cyan-500 text-slate-900 dark:text-white shadow-sm ring-1 ring-cyan-500/50'
                        : 'bg-white/50 dark:bg-slate-900/50 border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold truncate">{preset.title.split(' ')[0]}</span>
                      <span className={`text-[9px] px-1.5 py-0.2 rounded font-semibold uppercase ${
                        preset.badge === 'Complex' ? 'bg-purple-500/15 text-purple-500' :
                        preset.badge === 'Fast' ? 'bg-amber-500/15 text-amber-500' : 'bg-cyan-500/15 text-cyan-500'
                      }`}>
                        {preset.badge}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">{preset.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Model Selector based on task requirements */}
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block mb-1.5">
                Gemini Model Selection
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedModel('gemini-4-argon')}
                  className={`px-2.5 py-2 rounded-xl text-left border transition-all cursor-pointer ${
                    selectedModel === 'gemini-4-argon'
                      ? 'bg-purple-500/10 border-purple-500 text-purple-700 dark:text-purple-300 font-bold shadow-sm'
                      : 'bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400'
                  }`}
                  title="Complex tasks: advanced reasoning, mathematical derivation, STEM"
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Brain className="w-3 h-3 text-purple-500" />
                    <span>4 Argon</span>
                  </div>
                  <div className="text-[9px] text-slate-500 mt-0.5">Complex tasks</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedModel('gemini-4-hydrogen')}
                  className={`px-2.5 py-2 rounded-xl text-left border transition-all cursor-pointer ${
                    selectedModel === 'gemini-4-hydrogen'
                      ? 'bg-cyan-500/10 border-cyan-500 text-cyan-700 dark:text-cyan-300 font-bold shadow-sm'
                      : 'bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400'
                  }`}
                  title="General tasks: balanced speed, high quality responses"
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Compass className="w-3 h-3 text-cyan-500" />
                    <span>4 Hydrogen</span>
                  </div>
                  <div className="text-[9px] text-slate-500 mt-0.5">General tasks</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedModel('gemini-3.1-flash-lite')}
                  className={`px-2.5 py-2 rounded-xl text-left border transition-all cursor-pointer ${
                    selectedModel === 'gemini-3.1-flash-lite'
                      ? 'bg-amber-500/10 border-amber-500 text-amber-700 dark:text-amber-300 font-bold shadow-sm'
                      : 'bg-white/60 dark:bg-slate-900/60 border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400'
                  }`}
                  title="Fast tasks: lightning low latency, instant brainstorming"
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Zap className="w-3 h-3 text-amber-500" />
                    <span>Flash-Lite</span>
                  </div>
                  <div className="text-[9px] text-slate-500 mt-0.5">Fast tasks</div>
                </button>
              </div>
            </div>

            {/* Editable System Instruction */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Active System Instruction
                </label>
                <button
                  type="button"
                  onClick={() => setCustomSystemInstruction(activePreset.systemInstruction)}
                  className="text-[10px] text-cyan-600 dark:text-cyan-400 hover:underline flex items-center gap-1"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  Reset Role
                </button>
              </div>
              <textarea
                value={customSystemInstruction}
                onChange={(e) => setCustomSystemInstruction(e.target.value)}
                rows={2}
                className="w-full text-xs p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 focus:ring-1 focus:ring-cyan-500 focus:outline-none resize-none font-mono"
                placeholder="Enter system prompt for Gemini..."
              />
            </div>
          </div>
        )}

        {/* Active Infographic Context Banner */}
        {activeImage && (
          <div className="px-4 py-2 bg-cyan-500/10 dark:bg-cyan-950/30 border-b border-cyan-500/20 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 truncate pr-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse" />
              <span className="text-slate-600 dark:text-slate-300 font-medium">Viewing Visual:</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {activeImage.prompt}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleSendMessage(`Analyze the scientific and educational breakdown of: "${activeImage.prompt}". What are 3 additional visual sections that would enhance this infographic?`)}
              className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-[11px] shrink-0 transition-colors shadow-sm cursor-pointer"
            >
              Analyze Visual
            </button>
          </div>
        )}

        {/* Scrollable Message Thread */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div 
                key={msg.id} 
                className={`flex gap-3 items-start animate-in fade-in slide-in-from-bottom-2 duration-300 ${
                  isUser ? 'flex-row-reverse' : 'flex-row'
                }`}
              >
                {/* Avatar */}
                <div 
                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                    isUser 
                      ? 'bg-slate-800 dark:bg-slate-700 text-white' 
                      : 'bg-gradient-to-tr from-cyan-600 to-indigo-600 text-white'
                  }`}
                >
                  {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                {/* Message Bubble */}
                <div 
                  className={`max-w-[85%] rounded-2xl p-3.5 text-xs sm:text-sm shadow-sm relative group ${
                    isUser 
                      ? 'bg-cyan-600 text-white rounded-tr-none' 
                      : 'bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 rounded-tl-none'
                  }`}
                >
                  {/* Model tag and copy on bot messages */}
                  {!isUser && (
                    <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-slate-200/60 dark:border-white/10 text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5 text-cyan-500" />
                        {msg.modelUsed || 'gemini'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg.id, msg.content)}
                          className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors p-0.5 rounded cursor-pointer"
                          title="Copy response"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Body Text */}
                  <div className="leading-relaxed break-words">
                    {isUser ? msg.content : renderFormattedText(msg.content)}
                  </div>

                  {/* Quick Action: "Use in Infographic" button on AI suggestions */}
                  {!isUser && onUseTopic && (
                    <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          // Extract a clean topic string or first line
                          const firstLine = msg.content.split('\n')[0].replace(/^[#*-\s]+/, '').slice(0, 70);
                          onUseTopic(firstLine || msg.content.slice(0, 60));
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 transition-colors cursor-pointer"
                        title="Send this topic idea to the Infographic Creator"
                      >
                        <span>Visualize as Infographic</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex gap-3 items-start animate-in fade-in duration-300">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm animate-pulse">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-100 dark:bg-slate-800/90 rounded-2xl rounded-tl-none p-3.5 border border-slate-200/80 dark:border-white/10 shadow-sm">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="w-2 h-2 rounded-full bg-cyan-500 animate-ping" />
                  <span>Gemini ({selectedModel}) is thinking...</span>
                </div>
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-semibold">Error</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Quick Starters (if only 1 or 2 messages) */}
        {messages.length <= 2 && (
          <div className="px-4 py-2 border-t border-slate-200/60 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/50">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Suggested Starters:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {activePreset.suggestedStarters.map((starter, sIdx) => (
                <button
                  key={sIdx}
                  type="button"
                  onClick={() => handleSendMessage(starter)}
                  disabled={isLoading}
                  className="text-left text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 text-slate-700 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-400 border border-slate-200 dark:border-white/10 transition-all cursor-pointer truncate max-w-full"
                >
                  "{starter}"
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Input Bar */}
        <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900">
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-end gap-2 bg-slate-100 dark:bg-slate-800/80 rounded-2xl p-2 border border-slate-200 dark:border-white/10 focus-within:ring-2 focus-within:ring-cyan-500 focus-within:border-transparent transition-all"
          >
            <textarea
              ref={inputRef}
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message Gemini (${selectedModel})...`}
              rows={1}
              disabled={isLoading}
              className="flex-1 bg-transparent border-none outline-none text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 px-2 py-1 resize-none max-h-32 min-h-[36px]"
            />
            <button
              type="submit"
              disabled={isLoading || !inputMessage.trim()}
              className="p-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white shadow-md shadow-cyan-600/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
              title="Send message (Enter)"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 px-1">
            <span>Shift + Enter for new line</span>
            <span>Role: <strong className="text-slate-700 dark:text-slate-300">{activePreset.title}</strong></span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
