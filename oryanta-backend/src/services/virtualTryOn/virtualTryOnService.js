import { assertGenerationEnabled, VirtualTryOnError } from '../../config/gemini.js';
import { generateGeminiTryOn } from './geminiProvider.js';

const providers = { gemini: generateGeminiTryOn };

export const generateVirtualTryOn = async ({ personImage, productImage }) => {
  const config = assertGenerationEnabled();
  const provider = providers[config.provider];
  if (!provider) {
    throw new VirtualTryOnError(503, 'AI_PROVIDER_UNAVAILABLE', 'The configured virtual try-on provider is not available.');
  }

  return provider({ personImage, productImage, ...config });
};