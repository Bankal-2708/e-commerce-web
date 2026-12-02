export const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-image';
const supportedImageModels = new Set([DEFAULT_GEMINI_MODEL]);

export class VirtualTryOnError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const isPaidImageGenerationEnabled = () =>
  process.env.GEMINI_ALLOW_PAID_IMAGE_GENERATION === 'true';

export const getGeminiConfig = () => {
  const provider = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
  if (provider !== 'gemini') {
    throw new VirtualTryOnError(503, 'AI_PROVIDER_UNAVAILABLE', 'The configured virtual try-on provider is not available.');
  }

  const model = (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim();
  if (!supportedImageModels.has(model)) {
    throw new VirtualTryOnError(503, 'AI_MODEL_UNSUPPORTED', 'The configured Gemini model is not an approved image-generation model.');
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new VirtualTryOnError(503, 'AI_NOT_CONFIGURED', 'Gemini is not configured. Add a Gemini API key on the backend.');
  }

  return { provider, model, apiKey, timeoutMs: 90_000 };
};

export const assertGenerationEnabled = () => {
  if (!isPaidImageGenerationEnabled()) {
    throw new VirtualTryOnError(
      402,
      'PAID_IMAGE_GENERATION_DISABLED',
      'Gemini image generation is not available on the free API tier. Paid generation is disabled for this app; no image was sent to Google.'
    );
  }
  return getGeminiConfig();
};