import { GoogleGenAI } from '@google/genai';

// Separate from Virtual Try-On configuration.
export const getTextGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    const error = new Error('The stylist is not configured yet. Please try again later.');
    error.status = 503;
    error.code = 'AI_NOT_CONFIGURED';
    throw error;
  }

  return {
    client: new GoogleGenAI({
      apiKey,
      httpOptions: {
        timeout: 60000,
        retryOptions: { attempts: 1 },
      },
    }),
    model: process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-3.5-flash-lite',
  };
};

export const mapTextGeminiError = (error) => {
  const status = Number(
    error?.status ||
    error?.statusCode ||
    error?.response?.status ||
    0
  );

  const details = [
    error?.code,
    error?.message,
    error?.statusText,
  ].filter(Boolean).join(' ').toLowerCase();

  const mapped = new Error(
    'The stylist is temporarily unavailable. Please try again shortly.'
  );

  if (status === 429 || details.includes('quota') || details.includes('resource_exhausted') || details.includes('rate limit')) {
    mapped.status = 429;
    mapped.code = 'AI_QUOTA_EXCEEDED';
    mapped.message =
      'The stylist is busy right now. Please try again later.';
  } else if (status === 401 || status === 403 || details.includes('api key') || details.includes('unauthorized')) {
    mapped.status = status === 403 ? 403 : 401;
    mapped.code = 'AI_INVALID_CREDENTIALS';
    mapped.message = 'The stylist could not authenticate with Gemini. Please contact support.';
  } else if (status === 404 || details.includes('model not found') || details.includes('not supported')) {
    mapped.status = 404;
    mapped.code = 'AI_MODEL_UNAVAILABLE';
    mapped.message = 'The configured Gemini text model is unavailable. Please try again later.';
  } else if (status === 400 || details.includes('invalid argument')) {
    mapped.status = 400;
    mapped.code = 'AI_INVALID_REQUEST';
  } else if (status === 500) {
    mapped.status = 500;
    mapped.code = 'AI_PROVIDER_INTERNAL';
    mapped.message = 'The stylist encountered a provider error. Please try again later.';
  } else if (status === 504 || details.includes('timeout') || details.includes('timed out')) {
    mapped.status = 504;
    mapped.code = 'AI_PROVIDER_TIMEOUT';
  } else {
    mapped.status = 502;
    mapped.code = 'AI_PROVIDER_FAILED';
  }

  return mapped;
};

export const generateText = async (prompt) => {
  let model = process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-3.5-flash-lite';
  try {
    const config = getTextGeminiClient();
    model = config.model;
    console.info('AI Stylist Gemini request', { endpoint: '/api/ai-stylist/style-options', model });

    const interaction = await config.client.interactions.create({
      model,
      input: prompt,
      store: false,
      response_format: { type: 'text', mime_type: 'application/json' },
    });

    if (interaction?.status && interaction.status !== 'completed') {
      const error = new Error(`Gemini interaction finished with status ${interaction.status}.`);
      error.status = 502;
      error.code = 'AI_INCOMPLETE_RESPONSE';
      throw error;
    }

    const stepText = (interaction?.steps || [])
      .filter((step) => step.type === 'model_output')
      .flatMap((step) => step.content || [])
      .filter((part) => part.type === 'text')
      .map((part) => part.text || '')
      .join('');
    const text = interaction?.output_text || stepText;

    if (!text || !text.trim()) {
      console.error('AI Stylist Gemini empty response', {
        endpoint: '/api/ai-stylist/style-options',
        model,
        status: interaction?.status,
      });

      const error = new Error('Gemini returned an empty response.');
      error.code = 'AI_EMPTY_RESPONSE';
      throw error;
    }

    return text;
  } catch (error) {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const safeMessage = String(error?.message || 'Unknown provider error').replaceAll(apiKey || '\0', '[redacted]');
    console.error('AI Stylist Gemini error', {
      endpoint: '/api/ai-stylist/style-options',
      model,
      name: error?.name,
      status: error?.status || error?.statusCode,
      code: error?.code,
      message: safeMessage,
    });

    if (error.status && error.code) {
      throw error;
    }

    const mapped = mapTextGeminiError(error);
    mapped.cause = error;
    throw mapped;
  }
};
