import axios from 'axios';
import { logger } from '../logger.service';
import { AIProviderConfig, AIResponse, IAIProvider } from './ai-provider.types';
import { getActiveProviderConfig } from '../../config/ai-providers.config';

interface CacheEntry {
  response: AIResponse;
  timestamp: number;
}

export class AIService implements IAIProvider {
  private activeConfig: AIProviderConfig;
  private cache: Map<string, CacheEntry> = new Map();
  private maxCacheSize = 200;
  private cacheTTL = 5 * 60 * 1000; // 5 minutes

  // Circuit Breaker State
  private consecutiveFailures = 0;
  private circuitBreakerTripped = false;
  private breakerResetTime = 0;
  private failureThreshold = 5;
  private tripDuration = 30 * 1000; // 30 seconds

  constructor() {
    this.activeConfig = getActiveProviderConfig();
    logger.info(`AI Service initialized. Active Provider: ${this.activeConfig.name} (${this.activeConfig.model})`);
  }

  // Get active configuration metadata for dashboard
  getProviderMetadata() {
    return {
      providerId: this.activeConfig.id,
      name: this.activeConfig.name,
      logo: this.activeConfig.logo,
      model: this.activeConfig.model,
      temperature: this.activeConfig.temperature,
      maxTokens: this.activeConfig.maxTokens,
      circuitBreakerTripped: this.circuitBreakerTripped
    };
  }

  // Reload config dynamically if changed
  refreshConfig(modelOverride?: string, temperatureOverride?: number) {
    this.activeConfig = getActiveProviderConfig();
    if (modelOverride) this.activeConfig.model = modelOverride;
    if (temperatureOverride !== undefined) this.activeConfig.temperature = temperatureOverride;
  }

  private generateCacheKey(messages: { role: string; content: string }[], jsonMode: boolean): string {
    return JSON.stringify({ messages, jsonMode });
  }

  private checkCache(key: string): AIResponse | null {
    const cached = this.cache.get(key);
    if (!cached) return null;
    if (Date.now() - cached.timestamp > this.cacheTTL) {
      this.cache.delete(key);
      return null;
    }
    return cached.response;
  }

  private saveToCache(key: string, response: AIResponse) {
    if (this.cache.size >= this.maxCacheSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) this.cache.delete(oldestKey);
    }
    this.cache.set(key, {
      response,
      timestamp: Date.now()
    });
  }

  private checkCircuitBreaker(): boolean {
    if (this.circuitBreakerTripped) {
      if (Date.now() > this.breakerResetTime) {
        // Reset circuit breaker
        this.circuitBreakerTripped = false;
        this.consecutiveFailures = 0;
        logger.info('AI Service circuit breaker reset to CLOSED.');
        return true;
      }
      return false; // Tripped
    }
    return true; // CLOSED (healthy)
  }

  private handleFailure() {
    this.consecutiveFailures++;
    if (this.consecutiveFailures >= this.failureThreshold) {
      this.circuitBreakerTripped = true;
      this.breakerResetTime = Date.now() + this.tripDuration;
      logger.error(`AI Service circuit breaker TRIPPED! consecutiveFailures: ${this.consecutiveFailures}. AI calls disabled for ${this.tripDuration / 1000}s.`);
    }
  }

  private handleSuccess() {
    this.consecutiveFailures = 0;
    this.circuitBreakerTripped = false;
  }

  async generateChatCompletion(
    messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
    temperature: number = 0.7,
    maxTokens: number = 1000,
    jsonMode: boolean = false,
    modelOverride?: string
  ): Promise<AIResponse> {
    const startTime = Date.now();
    const cacheKey = this.generateCacheKey(messages, jsonMode);
    
    // Check Cache
    const cachedResponse = this.checkCache(cacheKey);
    if (cachedResponse) {
      logger.info(`AI Response cache HIT for provider ${this.activeConfig.name}`);
      return cachedResponse;
    }

    // Check Circuit Breaker
    if (!this.checkCircuitBreaker()) {
      logger.warn('AI Service circuit breaker is open. Returning mock/stub response.');
      return this.getMockResponse(messages, jsonMode, 'Circuit breaker open.');
    }

    // Refresh config parameters
    this.refreshConfig(modelOverride, temperature);

    // If API Key is missing, fallback to mock response
    if (!this.activeConfig.apiKey) {
      logger.warn(`AI API key missing for provider ${this.activeConfig.name}. Returning mock response.`);
      return this.getMockResponse(messages, jsonMode, 'API key missing.');
    }

    // Retry Logic
    let attempts = 0;
    const maxAttempts = 3;
    let lastError: any = null;

    while (attempts < maxAttempts) {
      attempts++;
      try {
        const payload: any = {
          model: this.activeConfig.model,
          messages,
          temperature,
          max_tokens: maxTokens
        };

        if (jsonMode) {
          payload.response_format = { type: 'json_object' };
        }

        const response = await axios.post(this.activeConfig.endpoint, payload, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.activeConfig.apiKey}`
          },
          timeout: 30000 // 30s timeout
        });

        // Validation
        const content = response.data?.choices?.[0]?.message?.content;
        if (content === undefined || content === null) {
          throw new Error('AI API responded with empty choices/message content.');
        }

        const promptTokens = response.data.usage?.prompt_tokens || 0;
        const completionTokens = response.data.usage?.completion_tokens || 0;
        const latencyMs = Date.now() - startTime;

        const result: AIResponse = {
          content,
          promptTokens,
          completionTokens,
          provider: this.activeConfig.name,
          model: this.activeConfig.model
        };

        // Telemetry logging
        logger.info(`AI API Response generated: provider=${result.provider}, model=${result.model}, latency=${latencyMs}ms, tokens=${promptTokens + completionTokens}`);

        this.handleSuccess();
        this.saveToCache(cacheKey, result);
        return result;

      } catch (err: any) {
        lastError = err;
        const errorData = err.response?.data ? JSON.stringify(err.response.data) : err.message;
        logger.warn(`AI API call attempt ${attempts}/${maxAttempts} failed: ${errorData}`);
        
        // Handle 429 (Rate Limit / Quota Exceeded)
        let retryDelay = attempts * 1000;
        if (err.response?.status === 429) {
          logger.warn(`AI API returned 429 Rate Limit. Attempting rate-limit mitigation...`);
          
          // Fallback from Gemini 2.5 (5 RPM) to Gemini 1.5 (15 RPM)
          if (this.activeConfig.id === 'gemini' && this.activeConfig.model.includes('2.5')) {
            logger.info(`Switching active model from ${this.activeConfig.model} to gemini-1.5-flash to handle rate limits.`);
            this.activeConfig.model = 'gemini-1.5-flash';
          }
          
          // Wait longer for the rate limit bucket to reset
          retryDelay = Math.max(3500, attempts * 2500);
        }

        // Wait before retry
        if (attempts < maxAttempts) {
          await new Promise(resolve => setTimeout(resolve, retryDelay));
        }
      }
    }

    // All retries failed
    this.handleFailure();
    logger.error(`AI API call completely failed after ${maxAttempts} attempts: ${lastError?.message}`);
    
    // Return mock response as a fallback to prevent app crashing
    return this.getMockResponse(messages, jsonMode, `AI call failed: ${lastError?.message}`);
  }

  private getMockResponse(
    messages: { role: string; content: string }[],
    jsonMode: boolean,
    reason: string
  ): AIResponse {
    if (jsonMode) {
      return {
        content: JSON.stringify({
          shouldReply: true,
          action: 'reply',
          reaction: '',
          draftReply: `Hey! I received your message. (MOCK AI fallback due to: ${reason})`,
          reasoning: 'API Call fallback initiated.'
        }),
        promptTokens: 0,
        completionTokens: 0,
        provider: this.activeConfig.name,
        model: this.activeConfig.model
      };
    }

    return {
      content: `Hey! I received your message. (MOCK AI fallback due to: ${reason})`,
      promptTokens: 0,
      completionTokens: 0,
      provider: this.activeConfig.name,
      model: this.activeConfig.model
    };
  }
}
