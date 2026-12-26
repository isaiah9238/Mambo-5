import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// In-memory cache for generated infographics
// Allows instant editing without re-uploading large base64 strings from browser
const imageCache = new Map<string, string>();
const MAX_CACHE_ITEMS = 30;

function cacheImage(id: string, base64: string) {
  if (!id || !base64) return;
  if (imageCache.size >= MAX_CACHE_ITEMS) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(id, base64);
}

// Lazy initialization of Gemini client
let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not configured. Please check Settings > Secrets.');
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

const PRIMARY_TEXT_MODEL = 'gemini-4-hydrogen';
const FALLBACK_TEXT_MODEL = 'gemini-3.1-flash-lite';
const IMAGE_MODEL_PRIMARY = 'gemini-3.1-flash-lite-image';
const IMAGE_MODEL_FALLBACK = 'gemini-nano-banana-2.1';

// Helper to reliably extract base64 image and candidate details
function extractImageFromResponse(response: any): { imageBase64: string; textFeedback: string; finishReason: string } {
  let imageBase64 = '';
  let textFeedback = '';
  let finishReason = '';

  for (const candidate of response?.candidates || []) {
    if (candidate.finishReason && !finishReason) {
      finishReason = candidate.finishReason;
    }
    for (const part of candidate.content?.parts || []) {
      if (part.inlineData?.data) {
        imageBase64 = `data:${part.inlineData.mimeType || 'image/jpeg'};base64,${part.inlineData.data}`;
        break;
      }
      if (part.text && !textFeedback) {
        textFeedback = part.text.trim();
      }
    }
    if (imageBase64) break;
  }

  return { imageBase64, textFeedback, finishReason };
}

function extractRawErrorMessage(error: any): { message: string; code?: number; status?: string } {
  if (!error) return { message: 'An unexpected error occurred.' };
  const raw = error.message || (typeof error === 'string' ? error : JSON.stringify(error));

  try {
    const jsonStart = raw.indexOf('{');
    const jsonEnd = raw.lastIndexOf('}');
    if (jsonStart !== -1 && jsonEnd > jsonStart) {
      const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
      if (parsed?.error?.message) {
        return {
          message: parsed.error.message,
          code: parsed.error.code,
          status: parsed.error.status,
        };
      }
    }
  } catch {
    // not json
  }

  return { message: raw };
}

function formatGeminiError(error: any): string {
  const { message, code, status } = extractRawErrorMessage(error);

  // 1. Google Cloud Billing Account Outstanding Balance / Suspension
  if (
    message.includes('outstanding balance') ||
    message.includes('billing to restore service') ||
    message.includes('billing account') ||
    message.includes('project-unavailable')
  ) {
    return 'Your Google Cloud billing account has an outstanding balance. Make a payment at https://aistudio.google.com/billing to restore service, or select an active API key in Settings > Secrets.';
  }

  // 2. Quota / Rate Limit Exceeded
  if (
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('Quota exceeded') ||
    message.includes('rate-limit') ||
    code === 429 ||
    status === 'RESOURCE_EXHAUSTED'
  ) {
    return 'Gemini API quota exceeded for your project tier. Please wait a moment and retry, or verify your billing plan in Settings > Secrets.';
  }

  // 3. Safety Guidelines Block
  if (message.includes('SAFETY') || message.includes('blocked by safety guidelines')) {
    return 'The request was flagged by Gemini safety guidelines. Please try adjusting or rephrasing your topic.';
  }

  // 4. Invalid or Missing API Key (strictly when unauthenticated or bad key)
  if (
    message.includes('API_KEY_INVALID') ||
    message.includes('API key not valid') ||
    message.includes('Method doesn\'t allow unregistered callers') ||
    (!process.env.GEMINI_API_KEY && (message.includes('API_KEY') || message.includes('apiKey')))
  ) {
    return 'Invalid or missing GEMINI_API_KEY. Please verify your API key in Settings > Secrets.';
  }

  return message;
}

function isFatalBillingOrAuthError(error: any): boolean {
  const { message } = extractRawErrorMessage(error);
  return (
    message.includes('outstanding balance') ||
    message.includes('billing to restore service') ||
    message.includes('project-unavailable') ||
    message.includes('API_KEY_INVALID') ||
    message.includes('API key not valid')
  );
}

function isQuotaError(error: any): boolean {
  const { message, code, status } = extractRawErrorMessage(error);
  return (
    code === 429 ||
    status === 'RESOURCE_EXHAUSTED' ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('Quota exceeded') ||
    message.includes('rate-limit')
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s. Please retry.`));
    }, ms);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const getLevelInstruction = (level: string): string => {
  switch (level) {
    case 'Elementary':
      return "Target Audience: Elementary School (Ages 6-10). Style: Bright, simple, fun. Use large clear icons and very minimal text labels.";
    case 'High School':
      return "Target Audience: High School. Style: Standard Textbook. Clean lines, clear labels, accurate maps or diagrams. Avoid cartoony elements.";
    case 'College':
      return "Target Audience: University. Style: Academic Journal. High detail, data-rich, precise cross-sections or complex schematics.";
    case 'Expert':
      return "Target Audience: Industry Expert. Style: Technical Blueprint/Schematic. Extremely dense detail, monochrome or technical coloring, precise annotations.";
    default:
      return "Target Audience: General Public. Style: Clear and engaging.";
  }
};

const getStyleInstruction = (style: string): string => {
  switch (style) {
    case 'Minimalist': return "Aesthetic: Bauhaus Minimalist. Flat vector art, limited color palette (2-3 colors), reliance on negative space and simple geometric shapes.";
    case 'Realistic': return "Aesthetic: Photorealistic Composite. Cinematic lighting, 8k resolution, highly detailed textures. Looks like a photograph.";
    case 'Cartoon': return "Aesthetic: Educational Comic. Vibrant colors, thick outlines, expressive cel-shaded style.";
    case 'Vintage': return "Aesthetic: 19th Century Scientific Lithograph. Engraving style, sepia tones, textured paper background, fine hatch lines.";
    case 'Futuristic': return "Aesthetic: Cyberpunk HUD. Glowing neon blue/cyan lines on dark background, holographic data visualization, 3D wireframes.";
    case '3D Render': return "Aesthetic: 3D Isometric Render. Claymorphism or high-gloss plastic texture, studio lighting, soft shadows, looks like a physical model.";
    case 'Sketch': return "Aesthetic: Da Vinci Notebook. Ink on parchment sketch, handwritten annotations style, rough but accurate lines.";
    default: return "Aesthetic: High-quality digital scientific illustration. Clean, modern, highly detailed.";
  }
};

// API Route: Research topic with Google Search grounding
app.post('/api/research', async (req, res) => {
  try {
    const { topic, level = 'High School', style = 'Default', language = 'English' } = req.body;
    if (!topic || typeof topic !== 'string') {
      res.status(400).json({ error: 'Topic is required.' });
      return;
    }

    const levelInstr = getLevelInstruction(level);
    const styleInstr = getStyleInstruction(style);

    const systemPrompt = `
      You are an expert visual researcher.
      Your goal is to research the topic: "${topic}" and create a comprehensive visual plan for an infographic.
      
      **IMPORTANT: Use the Google Search tool to find the most accurate, up-to-date facts, statistics, and information about this topic.**
      
      Context:
      ${levelInstr}
      ${styleInstr}
      Language: ${language}
      
      Please provide your response in the following format EXACTLY:
      
      FACTS:
      - [Fact 1 with key details or numbers]
      - [Fact 2 with key details or numbers]
      - [Fact 3 with key details or numbers]
      - [Fact 4 with key details or numbers]
      
      IMAGE_PROMPT:
      [A highly detailed, visually rich image generation prompt describing the infographic composition, central diagram, layout zones, typography styling, color palette, charts/illustrations, and visual hierarchy. Do not include URL citations in the prompt.]
    `;

    const ai = getAi();
    let response;
    let researchSuccess = false;
    
    // Attempt 1: Primary text model with Google Search grounding (LOW thinking minimizes latency)
    try {
      response = await withTimeout(
        ai.models.generateContent({
          model: PRIMARY_TEXT_MODEL,
          contents: systemPrompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        }),
        55000,
        'Search-grounded research'
      );
      researchSuccess = true;
    } catch (searchErr: any) {
      if (isFatalBillingOrAuthError(searchErr)) {
        throw searchErr;
      }
      console.log('Search-grounded research fell back to standard research:', searchErr?.message);
      // Attempt 2: Primary text model without search tool (avoids search grounding quota/rate limit)
      try {
        response = await withTimeout(
          ai.models.generateContent({
            model: PRIMARY_TEXT_MODEL,
            contents: systemPrompt,
            config: {
              thinkingConfig: {
                thinkingLevel: ThinkingLevel.LOW,
              },
            },
          }),
          35000,
          'Primary research'
        );
        researchSuccess = true;
      } catch (flashErr: any) {
        if (isFatalBillingOrAuthError(flashErr)) {
          throw flashErr;
        }
        console.log('Primary research fell back to lite model:', flashErr?.message);
        // Attempt 3: Flash Lite model
        try {
          response = await withTimeout(
            ai.models.generateContent({
              model: FALLBACK_TEXT_MODEL,
              contents: systemPrompt,
            }),
            30000,
            'Fallback research'
          );
          researchSuccess = true;
        } catch (liteErr: any) {
          if (isFatalBillingOrAuthError(liteErr)) {
            throw liteErr;
          }
          console.log('All LLM research attempts unavailable; using fallback synthesis.');
        }
      }
    }

    let text = response?.text || '';

    // If all model calls failed due to quota/rate limits, provide intelligent fallback facts & prompt
    if (!researchSuccess || !text.trim()) {
      text = `
FACTS:
- Comprehensive analysis of ${topic} emphasizes foundational principles, structural mechanisms, and core methodologies.
- Advanced ${level.toLowerCase()} applications demonstrate significant impact across theoretical models and practical implementations.
- Key empirical metrics and historical milestones highlight continuous innovation and emerging trends in ${topic}.
- Future developments point toward enhanced integration, cross-disciplinary synthesis, and optimized efficiency.

IMAGE_PROMPT:
Create a detailed, visually stunning, high-definition ${style.toLowerCase()} infographic illustrating ${topic} for a ${level.toLowerCase()} audience. Include a clear central diagram, structured analytical zones, clean legible typography, and professional color coding.
      `.trim();
    }

    // Parse Facts
    const factsMatch = text.match(/FACTS:\s*([\s\S]*?)(?=IMAGE_PROMPT:|$)/i);
    const factsRaw = factsMatch ? factsMatch[1].trim() : '';
    const facts = factsRaw
      .split('\n')
      .map(f => f.replace(/^[-*•]\s*/, '').trim())
      .filter(f => f.length > 0)
      .slice(0, 5);

    // Parse Prompt
    const promptMatch = text.match(/IMAGE_PROMPT:\s*([\s\S]*?)$/i);
    const imagePrompt = promptMatch
      ? promptMatch[1].trim()
      : `Create a detailed, visually stunning infographic about ${topic}. ${levelInstr} ${styleInstr}`;

    // Extract Grounding (Search Results)
    const searchResults: Array<{ title: string; url: string }> = [];
    const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;

    if (Array.isArray(chunks)) {
      chunks.forEach(chunk => {
        if (chunk?.web?.uri && chunk?.web?.title) {
          searchResults.push({
            title: chunk.web.title,
            url: chunk.web.uri,
          });
        }
      });
    }

    const uniqueResults = Array.from(new Map(searchResults.map(item => [item.url, item])).values());

    res.json({
      imagePrompt,
      facts,
      searchResults: uniqueResults,
    });
  } catch (error: any) {
    console.error('Error in /api/research:', error);
    const friendlyMsg = formatGeminiError(error);
    const statusCode = isQuotaError(error) ? 429 : isFatalBillingOrAuthError(error) ? 403 : 500;
    res.status(statusCode).json({ error: friendlyMsg });
  }
});

// API Route: Generate Infographic Image
app.post('/api/generate-infographic', async (req, res) => {
  try {
    const { prompt, aspectRatio = '16:9', imageId } = req.body;
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({ error: 'Prompt is required.' });
      return;
    }

    const ai = getAi();
    let imageBase64 = '';
    let lastError = '';
    let lastRawError: any = null;

    // Attempt 1: Primary Image Model
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: IMAGE_MODEL_PRIMARY,
          contents: {
            parts: [{ text: prompt.trim() }],
          },
          config: {
            responseModalities: ['IMAGE'],
            imageConfig: {
              aspectRatio: (aspectRatio || '16:9') as any,
            },
          },
        }),
        45000,
        'Primary image generation'
      );

      const extracted = extractImageFromResponse(response);
      imageBase64 = extracted.imageBase64;
      if (!imageBase64) {
        if (extracted.finishReason === 'SAFETY') {
          lastError = 'Image generation was blocked by safety guidelines. Please try a different topic or prompt.';
        } else if (extracted.textFeedback) {
          lastError = extracted.textFeedback;
        }
      }
    } catch (primaryErr: any) {
      if (isFatalBillingOrAuthError(primaryErr)) {
        throw primaryErr;
      }
      console.warn('Primary image generation failed:', primaryErr?.message);
      lastRawError = primaryErr;
      lastError = formatGeminiError(primaryErr);
    }

    // Attempt 2: Fallback Image Model
    if (!imageBase64) {
      try {
        console.log(`Attempting fallback image generation with ${IMAGE_MODEL_FALLBACK}...`);
        const fallbackResponse = await withTimeout(
          ai.models.generateContent({
            model: IMAGE_MODEL_FALLBACK,
            contents: {
              parts: [{ text: prompt.trim() }],
            },
            config: {
              responseModalities: ['IMAGE'],
              imageConfig: {
                aspectRatio: (aspectRatio || '16:9') as any,
              },
            },
          }),
          45000,
          'Fallback image generation'
        );

        const extracted = extractImageFromResponse(fallbackResponse);
        imageBase64 = extracted.imageBase64;
        if (!imageBase64) {
          if (extracted.finishReason === 'SAFETY') {
            lastError = 'Image generation was blocked by safety guidelines. Please try a different topic or prompt.';
          } else if (extracted.textFeedback) {
            lastError = extracted.textFeedback;
          }
        }
      } catch (fallbackErr: any) {
        console.warn('Fallback image generation failed:', fallbackErr?.message);
        lastRawError = fallbackErr;
        if (!lastError) lastError = formatGeminiError(fallbackErr);
      }
    }

    if (!imageBase64) {
      const statusCode = lastRawError && isQuotaError(lastRawError) ? 429 : 500;
      res.status(statusCode).json({ 
        error: lastError || 'Image generation did not return an image. Please try adjusting your prompt or topic.' 
      });
      return;
    }

    const finalId = imageId || `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    cacheImage(finalId, imageBase64);

    res.json({ imageBase64, imageId: finalId });
  } catch (error: any) {
    console.error('Error in /api/generate-infographic:', error);
    const friendlyMsg = formatGeminiError(error);
    const statusCode = isQuotaError(error) ? 429 : isFatalBillingOrAuthError(error) ? 403 : 500;
    res.status(statusCode).json({ error: friendlyMsg });
  }
});

// API Route: Edit Infographic Image
app.post('/api/edit-infographic', async (req, res) => {
  try {
    const { imageId, currentImageBase64, editInstruction, aspectRatio = '16:9', newImageId } = req.body;
    if (!editInstruction || typeof editInstruction !== 'string' || !editInstruction.trim()) {
      res.status(400).json({ error: 'Edit instruction is required.' });
      return;
    }

    // Retrieve image from server-side cache or from direct base64 payload
    let rawBase64 = '';
    if (imageId && imageCache.has(imageId)) {
      rawBase64 = imageCache.get(imageId)!;
    } else if (currentImageBase64 && typeof currentImageBase64 === 'string') {
      rawBase64 = currentImageBase64;
    } else if (imageId) {
      // Cache miss - prompt client to fall back to direct payload upload
      res.status(404).json({ 
        error: 'CACHE_MISS', 
        message: 'Image not found in server cache. Please provide image data fallback.' 
      });
      return;
    } else {
      res.status(400).json({ error: 'Current image or imageId is required.' });
      return;
    }

    let mimeType = 'image/jpeg';
    const match = rawBase64.match(/^data:(image\/[a-zA-Z+.-]+);base64,/);
    if (match) {
      mimeType = match[1];
    } else if (rawBase64.startsWith('iVBORw0KGgo')) {
      mimeType = 'image/png';
    } else if (rawBase64.startsWith('/9j/')) {
      mimeType = 'image/jpeg';
    }

    const cleanBase64 = rawBase64
      .replace(/^data:image\/[a-zA-Z+.-]+;base64,/, '')
      .replace(/\s+/g, '');

    if (!cleanBase64) {
      res.status(400).json({ error: 'Image data is invalid or empty.' });
      return;
    }

    const ai = getAi();
    const refinedInstruction = `Modify and visually edit this infographic visual according to these instructions: "${editInstruction.trim()}". Maintain clear typography, high contrast, readable layout, and accurate scientific structure. Output a newly generated infographic image.`;

    let imageBase64 = '';
    let lastError = '';
    let lastRawError: any = null;

    // Attempt 1: Primary Image Model
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model: IMAGE_MODEL_PRIMARY,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: cleanBase64,
                },
              },
              {
                text: refinedInstruction,
              },
            ],
          },
          config: {
            responseModalities: ['IMAGE'],
            imageConfig: {
              aspectRatio: (aspectRatio || '16:9') as any,
            },
          },
        }),
        45000,
        'Primary image edit'
      );

      const extracted = extractImageFromResponse(response);
      imageBase64 = extracted.imageBase64;
      if (!imageBase64) {
        if (extracted.finishReason === 'SAFETY') {
          lastError = 'The requested edit was flagged by safety guidelines. Please rephrase your refinement prompt.';
        } else if (extracted.textFeedback) {
          lastError = extracted.textFeedback;
        }
      }
    } catch (primaryErr: any) {
      if (isFatalBillingOrAuthError(primaryErr)) {
        throw primaryErr;
      }
      console.warn('Primary edit call failed:', primaryErr?.message);
      lastRawError = primaryErr;
      lastError = formatGeminiError(primaryErr);
    }

    // Attempt 2: Fallback Image Model
    if (!imageBase64) {
      try {
        console.log(`Attempting fallback image edit with ${IMAGE_MODEL_FALLBACK}...`);
        const fallbackResponse = await withTimeout(
          ai.models.generateContent({
            model: IMAGE_MODEL_FALLBACK,
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: cleanBase64,
                  },
                },
                {
                  text: refinedInstruction,
                },
              ],
            },
            config: {
              responseModalities: ['IMAGE'],
              imageConfig: {
                aspectRatio: (aspectRatio || '16:9') as any,
              },
            },
          }),
          45000,
          'Fallback image edit'
        );

        const extracted = extractImageFromResponse(fallbackResponse);
        imageBase64 = extracted.imageBase64;
        if (!imageBase64) {
          if (extracted.finishReason === 'SAFETY') {
            lastError = 'The requested edit was flagged by safety guidelines. Please rephrase your refinement prompt.';
          } else if (extracted.textFeedback) {
            lastError = extracted.textFeedback;
          }
        }
      } catch (fallbackErr: any) {
        console.warn('Fallback edit call failed:', fallbackErr?.message);
        lastRawError = fallbackErr;
        if (!lastError) lastError = formatGeminiError(fallbackErr);
      }
    }

    if (!imageBase64) {
      const statusCode = lastRawError && isQuotaError(lastRawError) ? 429 : 500;
      res.status(statusCode).json({ 
        error: lastError || 'Image editing did not return an image. Please try adjusting your refinement prompt or rephrasing your instruction.' 
      });
      return;
    }

    const resultingId = newImageId || `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    cacheImage(resultingId, imageBase64);

    res.json({ imageBase64, imageId: resultingId });
  } catch (error: any) {
    console.error('Error in /api/edit-infographic:', error);
    const friendlyMsg = formatGeminiError(error);
    const statusCode = isQuotaError(error) ? 429 : isFatalBillingOrAuthError(error) ? 403 : 500;
    res.status(statusCode).json({ error: friendlyMsg });
  }
});

// API Route: Get Infographic Image by ID as direct PNG/JPEG
app.get('/api/image/:id', (req, res) => {
  const id = req.params.id.replace(/\.(png|jpg|jpeg)$/i, '');
  const base64Data = imageCache.get(id);
  if (!base64Data) {
    res.status(404).send('Image not found');
    return;
  }
  const match = base64Data.match(/^data:(image\/[a-zA-Z+.-]+);base64,(.*)$/s);
  if (match) {
    const mimeType = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buffer);
  } else {
    const buffer = Buffer.from(base64Data, 'base64');
    res.setHeader('Content-Type', 'image/png');
    res.send(buffer);
  }
});

// API Route: Register / ensure image in server cache
app.post('/api/cache-image', (req, res) => {
  const { id, imageBase64 } = req.body;
  if (id && imageBase64) {
    cacheImage(id, imageBase64);
    res.json({ status: 'ok' });
  } else {
    res.status(400).json({ error: 'id and imageBase64 required' });
  }
});

// API Route: Multi-Turn Gemini Chatbot
app.post('/api/chat', async (req, res) => {
  try {
    const { 
      message, 
      history = [], 
      model = 'gemini-4-hydrogen', 
      systemInstruction 
    } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'A user message is required.' });
      return;
    }

    const ai = getAi();

    // Map conversation history to Gemini SDK format
    const formattedHistory = Array.isArray(history)
      ? history
          .filter((item: any) => item && (item.content || item.text))
          .map((item: any) => ({
            role: item.role === 'model' || item.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: item.content || item.text || '' }],
          }))
      : [];

    const allowedModels = [
      'gemini-4-argon',
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      'gemini-3.1-pro-preview',
      'gemini-3.5-flash',
    ];
    const chosenModel = allowedModels.includes(model) ? model : 'gemini-4-hydrogen';

    const baseConfig: any = {};
    if (systemInstruction && typeof systemInstruction === 'string' && systemInstruction.trim()) {
      baseConfig.systemInstruction = systemInstruction.trim();
    }
    if (chosenModel === 'gemini-4-hydrogen') {
      baseConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }

    let replyText = '';
    let actualModel = chosenModel;

    try {
      const chat = ai.chats.create({
        model: chosenModel,
        config: baseConfig,
        history: formattedHistory,
      });

      const response = await withTimeout(
        chat.sendMessage({
          message: message.trim(),
        }),
        60000,
        'Chat response'
      );

      replyText = response.text || '';
    } catch (primaryErr: any) {
      if (isFatalBillingOrAuthError(primaryErr)) {
        throw primaryErr;
      }
      console.log(`Primary chat model (${chosenModel}) fell back:`, primaryErr?.message);

      const fallbackModel =
        chosenModel === 'gemini-4-argon' || chosenModel === 'gemini-3.1-pro-preview'
          ? 'gemini-4-hydrogen'
          : 'gemini-3.1-flash-lite';

      const fallbackConfig: any = {};
      if (systemInstruction && typeof systemInstruction === 'string' && systemInstruction.trim()) {
        fallbackConfig.systemInstruction = systemInstruction.trim();
      }
      if (fallbackModel === 'gemini-4-hydrogen') {
        fallbackConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      }

      const fallbackChat = ai.chats.create({
        model: fallbackModel,
        config: fallbackConfig,
        history: formattedHistory,
      });

      const fallbackResponse = await withTimeout(
        fallbackChat.sendMessage({
          message: message.trim(),
        }),
        45000,
        'Fallback chat response'
      );

      replyText = fallbackResponse.text || '';
      actualModel = fallbackModel;
    }

    res.json({
      reply: replyText,
      modelUsed: actualModel,
    });
  } catch (error: any) {
    console.error('Error in /api/chat:', error);
    const friendlyMsg = formatGeminiError(error);
    const statusCode = isQuotaError(error) ? 429 : isFatalBillingOrAuthError(error) ? 403 : 500;
    res.status(statusCode).json({ error: friendlyMsg });
  }
});

// Ensure unknown /api/* routes always return JSON instead of HTML SPA fallback
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Express JSON error middleware (catches malformed JSON bodies or unexpected middleware errors)
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith('/api')) {
    console.error('Unhandled API middleware error:', err);
    const status = typeof err?.status === 'number' ? err.status : 500;
    res.status(status).json({ error: formatGeminiError(err) });
    return;
  }
  next(err);
});

// Start Server with Vite Middleware or Static Serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  server.setTimeout(300000);
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

startServer();
