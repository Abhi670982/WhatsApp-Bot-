export interface AIProviderConfig {
  id: string;           // 'gemini' | 'grok' | 'openai' | 'claude' | 'deepseek'
  name: string;         // Display name
  model: string;
  logo: string;         // Emoji or CSS icon class representation
  apiKey: string;
  maxTokens: number;
  temperature: number;
  endpoint: string;
}

export interface AIResponse {
  content: string;
  promptTokens: number;
  completionTokens: number;
  provider: string;
  model: string;
}

export interface IAIProvider {
  generateChatCompletion(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    temperature?: number,
    maxTokens?: number,
    jsonMode?: boolean,
    modelOverride?: string
  ): Promise<AIResponse>;
}
