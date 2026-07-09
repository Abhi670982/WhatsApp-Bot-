import { AIProviderConfig } from '../services/ai/ai-provider.types';

export const AI_PROVIDERS: Record<string, Omit<AIProviderConfig, 'apiKey' | 'model' | 'maxTokens' | 'temperature'>> = {
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    logo: '♊',
    endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  },
  grok: {
    id: 'grok',
    name: 'Grok',
    logo: '🤖',
    endpoint: 'https://api.x.ai/v1/chat/completions',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    logo: '🟢',
    endpoint: 'https://api.openai.com/v1/chat/completions',
  },
  claude: {
    id: 'claude',
    name: 'Claude',
    logo: '🧡',
    endpoint: 'https://api.anthropic.com/v1/messages', // note: for OpenAI compatible format or direct Anthropic SDK
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    logo: '🔵',
    endpoint: 'https://api.deepseek.com/v1/chat/completions',
  }
};

export const getActiveProviderConfig = (): AIProviderConfig => {
  const providerId = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  const providerPreset = AI_PROVIDERS[providerId] || AI_PROVIDERS.gemini;

  // Read environment variable keys dynamically or fall back to GROK values for compatibility
  let apiKey = '';
  let model = '';

  if (providerId === 'grok') {
    apiKey = process.env.AI_API_KEY || process.env.GROK_API_KEY || '';
    model = process.env.AI_MODEL || process.env.GROK_MODEL || 'grok-2-1212';
  } else if (providerId === 'gemini') {
    // If provider is Gemini, we check AI_API_KEY/AI_MODEL first, then fallback to GROK keys if they contain Gemini key/model
    apiKey = process.env.AI_API_KEY || process.env.GROK_API_KEY || '';
    model = process.env.AI_MODEL || process.env.GROK_MODEL || 'gemini-2.5-flash';
  } else {
    // Other providers
    apiKey = process.env[`AI_${providerId.toUpperCase()}_API_KEY`] || process.env.AI_API_KEY || '';
    model = process.env[`AI_${providerId.toUpperCase()}_MODEL`] || process.env.AI_MODEL || '';
  }

  const maxTokens = parseInt(process.env.AI_MAX_TOKENS || process.env.MAX_TOKENS || '1000', 10);
  const temperature = parseFloat(process.env.AI_TEMPERATURE || process.env.TEMPERATURE || '0.7');

  return {
    ...providerPreset,
    apiKey,
    model,
    maxTokens,
    temperature,
  };
};
