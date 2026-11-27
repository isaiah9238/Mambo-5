/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { ComplexityLevel, VisualStyle, ResearchResult, Language, AspectRatio, ChatModelKey } from "../types";

export function cleanErrorMessage(err: any): string {
  if (!err) return 'An unexpected error occurred.';
  const msg = typeof err === 'string' ? err : (err.message || String(err));

  if (
    msg.includes('outstanding balance') ||
    msg.includes('billing to restore service') ||
    msg.includes('aistudio.google.com/billing') ||
    msg.includes('project-unavailable')
  ) {
    return 'Your Google Cloud billing account has an outstanding balance. Make a payment at https://aistudio.google.com/billing to restore service, or select an active API key in Settings > Secrets.';
  }

  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('quota') || msg.includes('Quota exceeded')) {
    return 'Gemini API quota reached. Please wait a few moments and retry, or check your API key quota in Settings.';
  }

  if (msg.includes('Unexpected token') && (msg.includes('<!doctype') || msg.includes('<html') || msg.includes('is not valid JSON'))) {
    return 'The server returned an unexpected response while processing your request. Please wait a moment and try again.';
  }

  try {
    const jsonStart = msg.indexOf('{');
    const jsonEnd = msg.lastIndexOf('}');
    if (jsonStart !== -1 && jsonEnd > jsonStart) {
      const parsed = JSON.parse(msg.slice(jsonStart, jsonEnd + 1));
      if (parsed?.error?.message) {
        return cleanErrorMessage(parsed.error.message);
      }
    }
  } catch {
    // not json
  }
  return msg;
}

/**
 * Safely parses an API response as JSON. If the server or gateway returns HTML
 * (e.g. a 502/504 timeout page or SPA fallback), throws a clear actionable error
 * instead of `Unexpected token '<', "<!doctype "... is not valid JSON`.
 */
async function parseApiJson<T>(response: Response, actionLabel: string): Promise<T> {
  const rawText = await response.text();
  const trimmed = rawText.trim();
  const looksLikeHtml =
    trimmed.startsWith('<') ||
    /^<!doctype/i.test(trimmed) ||
    /^<html/i.test(trimmed);

  let parsed: any = null;
  if (trimmed && !looksLikeHtml) {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const serverMsg = parsed?.error || parsed?.message;
    if (serverMsg) {
      throw new Error(cleanErrorMessage(serverMsg));
    }
    if (response.status === 429) {
      throw new Error('Gemini API quota reached. Please wait a few moments and retry, or check your API key quota in Settings.');
    }
    if (response.status === 502 || response.status === 503 || response.status === 504 || looksLikeHtml) {
      throw new Error(`${actionLabel} was interrupted by a temporary server or gateway timeout (${response.status}). Please retry in a few seconds.`);
    }
    throw new Error(`${actionLabel} failed with status ${response.status}.`);
  }

  if (looksLikeHtml || parsed === null) {
    throw new Error(`${actionLabel} received a non-JSON response from the server. The dev server may be restarting — please retry in a moment.`);
  }

  return parsed as T;
}

export const researchTopicForPrompt = async (
  topic: string,
  level: ComplexityLevel,
  style: VisualStyle,
  language: Language
): Promise<ResearchResult> => {
  try {
    const response = await fetch('/api/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, level, style, language }),
    });

    return await parseApiJson<ResearchResult>(response, 'Topic research');
  } catch (err: any) {
    if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
      throw new Error('Could not connect to the backend server. Please check your network and try again.');
    }
    throw new Error(cleanErrorMessage(err));
  }
};

export const generateInfographicImage = async (
  prompt: string,
  aspectRatio: AspectRatio = '16:9',
  imageId?: string
): Promise<{ imageBase64: string; imageId: string }> => {
  try {
    const response = await fetch('/api/generate-infographic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, aspectRatio, imageId }),
    });

    const data = await parseApiJson<{ imageBase64?: string; imageId?: string }>(
      response,
      'Infographic generation'
    );
    if (!data.imageBase64) {
      throw new Error('Image generation completed without returning an image.');
    }
    return {
      imageBase64: data.imageBase64,
      imageId: data.imageId || imageId || Date.now().toString(),
    };
  } catch (err: any) {
    if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
      throw new Error('Could not connect to the backend server. Please check your network and try again.');
    }
    throw new Error(cleanErrorMessage(err));
  }
};

export const editInfographicImage = async (
  currentImage: { id?: string; data: string },
  editInstruction: string,
  aspectRatio: AspectRatio = '16:9',
  newImageId?: string
): Promise<{ imageBase64: string; imageId: string }> => {
  // Step 1: Lightweight cache-first request (~150 bytes)
  // Speeds up response and avoids transmitting megabytes if server has image cached
  if (currentImage.id) {
    try {
      const response = await fetch('/api/edit-infographic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageId: currentImage.id,
          editInstruction,
          aspectRatio,
          newImageId
        }),
      });

      if (response.ok) {
        const data = await parseApiJson<{ imageBase64?: string; imageId?: string }>(
          response,
          'Image refinement'
        );
        if (data.imageBase64) {
          return {
            imageBase64: data.imageBase64,
            imageId: data.imageId || newImageId || Date.now().toString(),
          };
        }
      } else {
        console.warn(`Lightweight edit request returned status ${response.status}. Falling back to full image payload...`);
      }
    } catch (err: any) {
      console.warn('Lightweight edit request failed, falling back to full image payload upload...', err?.message);
    }
  }

  // Step 2: Fallback with direct image base64 data
  try {
    const response = await fetch('/api/edit-infographic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageId: currentImage.id,
        currentImageBase64: currentImage.data,
        editInstruction,
        aspectRatio,
        newImageId
      }),
    });

    const data = await parseApiJson<{ imageBase64?: string; imageId?: string }>(
      response,
      'Image refinement'
    );
    if (!data.imageBase64) {
      throw new Error('Image editing completed without returning an image.');
    }
    return {
      imageBase64: data.imageBase64,
      imageId: data.imageId || newImageId || Date.now().toString(),
    };
  } catch (err: any) {
    if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
      throw new Error('Could not connect to the backend server. Please check your network and try again.');
    }
    throw new Error(cleanErrorMessage(err));
  }
};

export const sendChatMessage = async (
  message: string,
  history: Array<{ role: 'user' | 'model'; content: string }>,
  model: ChatModelKey = 'gemini-4-hydrogen',
  systemInstruction?: string
): Promise<{ reply: string; modelUsed: string }> => {
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        history,
        model,
        systemInstruction,
      }),
    });

    const data = await parseApiJson<{ reply?: string; modelUsed?: string }>(
      response,
      'Chat request'
    );
    return {
      reply: data.reply || '',
      modelUsed: data.modelUsed || model,
    };
  } catch (err: any) {
    if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
      throw new Error('Could not connect to the backend server. Please check your network and try again.');
    }
    throw new Error(cleanErrorMessage(err));
  }
};
