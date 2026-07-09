import dotenv from 'dotenv';
import path from 'path';

// Force load .env from the backend directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import axios from 'axios';

async function test() {
  console.log('--- Running Gemini Diagnostic Tool ---');
  const apiKey = process.env.GROK_API_KEY || '';
  const modelName = process.env.GROK_MODEL || 'gemini-1.5-flash';
  
  console.log('API Key Status:', apiKey ? `Found (${apiKey.substring(0, 8)}...)` : 'Not Found (Check backend/.env)');
  console.log('Model Name Configured:', modelName);

  if (!apiKey) {
    console.error('Error: GROK_API_KEY is empty in backend/.env.');
    return;
  }

  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  const payload = {
    model: 'gemini-2.5-flash',
    messages: [
      { role: 'system', content: 'You are a testing assistant. Respond with the word: SUCCESS' },
      { role: 'user', content: 'Verify connection.' }
    ]
  };

  try {
    console.log('Sending request to Google Gemini OpenAI-compatible API with gemini-2.5-flash...');
    const res = await axios.post(endpoint, payload, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      timeout: 10000
    });
    console.log('\n--- SUCCESS! ---');
    console.log('Status Code:', res.status);
    console.log('Response Content:', res.data.choices?.[0]?.message?.content || JSON.stringify(res.data));
  } catch (err: any) {
    console.error('\n--- FAILURE! ---');
    if (err.response) {
      console.error('HTTP Status:', err.response.status);
      console.error('API Error Response:', JSON.stringify(err.response.data));
    } else {
      console.error('Error Message:', err.message);
    }
  }
}

test();
