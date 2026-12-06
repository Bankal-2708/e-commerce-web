
import { GoogleGenAI } from '@google/genai';
import { VirtualTryOnError } from '../../config/gemini.js';
import { validateImageContent } from '../../config/uploads.js';

export const TRY_ON_PROMPT =
  'Create a realistic fashion virtual try-on image. The person in the first image should appear wearing the garment shown in the second image. Preserve the person’s identity, facial features, body proportions, pose, and original background as closely as possible. Reproduce the garment’s color, pattern, fabric appearance, cut, and design accurately. Make the garment look naturally fitted. Do not add unrelated accessories or change the person’s identity.';

const mapProviderError = (error) => {
  const status = Number(
    error?.status ?? error?.statusCode ?? error?.response?.status
  );

  const detail = [
    error?.name,
    error?.code,
    error?.message,
    error?.statusText,
  ].filter(Boolean).join(' ').toLowerCase();

  if (status === 400) {
    return new VirtualTryOnError(
      400,
      'AI_INVALID_REQUEST',
      'Gemini rejected the try-on request. Check the model, image inputs, and request format.'
    );
  }

  if (status === 401 || status === 403 || detail.includes('api key')) {
    return new VirtualTryOnError(
      502,
      'AI_INVALID_CREDENTIALS',
      'Gemini rejected the API credentials. Check your API key and project access.'
    );
  }

  if (status === 429 || detail.includes('quota') || detail.includes('resource_exhausted')) {
    return new VirtualTryOnError(
      429,
      'AI_QUOTA_EXCEEDED',
      'Gemini image generation quota is unavailable or exhausted. Check your project quota and billing.'
    );
  }

  if (status === 404 || detail.includes('not found') || detail.includes('unsupported model')) {
    return new VirtualTryOnError(
      503,
      'AI_MODEL_UNSUPPORTED',
      'The configured Gemini image model is unavailable for this API project.'
    );
  }

  if (status === 504 || detail.includes('timeout') || detail.includes('timed out')) {
    return new VirtualTryOnError(
      504,
      'AI_PROVIDER_TIMEOUT',
      'Gemini did not finish the image request in time.'
    );
  }

  return new VirtualTryOnError(
    502,
    'AI_PROVIDER_FAILED',
    'Gemini could not generate a try-on preview. Please try again later.'
  );
};

export const createGeminiProvider = ({
  clientFactory = (options) => new GoogleGenAI(options),
} = {}) => async ({
  personImage,
  productImage,
  model,
  apiKey,
  timeoutMs = 120000,
}) => {
  try {
    const client = clientFactory({
      apiKey,
      httpOptions: {
        timeout: timeoutMs,
        retryOptions: { attempts: 1 },
      },
    });

    const response = await client.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: TRY_ON_PROMPT },
            {
              inlineData: {
                mimeType: personImage.mimeType,
                data: personImage.buffer.toString('base64'),
              },
            },
            {
              inlineData: {
                mimeType: productImage.mimeType,
                data: productImage.buffer.toString('base64'),
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['IMAGE'],
        imageConfig: {
          aspectRatio: '3:4',
          imageSize: '1K',
        },
      },
    });

    const parts = response?.candidates?.[0]?.content?.parts || [];

    const imagePart = parts.find(
      (part) => part.inlineData?.data
    );

    if (!imagePart) {
      throw new VirtualTryOnError(
        502,
        'AI_IMAGE_MISSING',
        'Gemini did not return a generated image.'
      );
    }

    const mimeType = imagePart.inlineData.mimeType || 'image/png';

    const extensionByMime = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
    };

    const extension = extensionByMime[mimeType];
    const generatedBuffer = Buffer.from(
      imagePart.inlineData.data,
      'base64'
    );

    if (
      !extension ||
      generatedBuffer.length === 0 ||
      generatedBuffer.length > 20 * 1024 * 1024 ||
      !validateImageContent({
        buffer: generatedBuffer,
        originalname: `generated.${extension}`,
      })
    ) {
      throw new VirtualTryOnError(
        502,
        'AI_IMAGE_INVALID',
        'Gemini returned an invalid image.'
      );
    }

    return {
      imageBase64: generatedBuffer.toString('base64'),
      mimeType,
      model,
    };
  } catch (error) {
    if (error instanceof VirtualTryOnError) {
      throw error;
    }

    // Log the provider response for local debugging.
    // Never log the API key or image contents.
    console.error('Gemini provider request failed:', {
      name: error?.name,
      status: error?.status,
      code: error?.code,
      message: error?.message,
    });

    throw mapProviderError(error);
  }
};

export const generateGeminiTryOn = createGeminiProvider();
