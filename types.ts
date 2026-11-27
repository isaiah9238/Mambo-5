/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
export type AspectRatio = '16:9' | '9:16' | '1:1';

export type ComplexityLevel = 'Elementary' | 'High School' | 'College' | 'Expert';

export type VisualStyle = 'Default' | 'Minimalist' | 'Realistic' | 'Cartoon' | 'Vintage' | 'Futuristic' | '3D Render' | 'Sketch';

export type Language = 'English' | 'Spanish' | 'French' | 'German' | 'Mandarin' | 'Japanese' | 'Hindi' | 'Arabic' | 'Portuguese' | 'Russian';

export interface GeneratedImage {
  id: string;
  data: string; // Base64 data URL
  prompt: string;
  originalPrompt?: string; // Full text prompt used to generate this specific infographic
  timestamp: number;
  level?: ComplexityLevel;
  style?: VisualStyle;
  language?: Language;
  facts?: string[];
  searchResults?: SearchResultItem[];
}

export interface SearchResultItem {
  title: string;
  url: string;
}

export interface ResearchResult {
  imagePrompt: string;
  facts: string[];
  searchResults: SearchResultItem[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  modelUsed?: string;
}

export type ChatModelKey = 'gemini-4-argon' | 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite' | 'gemini-3.5-flash' | 'gemini-3.1-pro-preview';

export type ChatRoleKey = 'architect' | 'scientist' | 'ideator' | 'custom';

export interface ChatRolePreset {
  id: ChatRoleKey;
  title: string;
  subtitle: string;
  badge: string;
  recommendedModel: ChatModelKey;
  systemInstruction: string;
  suggestedStarters: string[];
}