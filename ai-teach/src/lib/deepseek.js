import OpenAI from "openai";

/**
 * DeepSeek API Configuration
 * This module provides a unified interface for LLM calls with automatic fallback to OpenAI
 */

const DEEPSEEK_API_URL = process.env.DEEPSEEK_API_URL || "https://api.deepseek.com/chat/completions";
const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL || "deepseek-chat";
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// Initialize OpenAI client for fallback
const openai = new OpenAI({
  apiKey: OPENAI_API_KEY,
});

/**
 * Call DeepSeek API with the given messages
 * @param {Array} messages - Array of message objects with role and content
 * @param {Object} options - Additional options for the API call
 * @returns {Promise<Object>} - API response
 */
async function callDeepSeek(messages, options = {}) {
  if (!DEEPSEEK_API_KEY) {
    throw new Error("DEEPSEEK_API_KEY is not configured");
  }

  const {
    model = DEEPSEEK_MODEL,
    temperature = 0.7,
    max_tokens = 2000,
    response_format = null,
  } = options;

  const requestBody = {
    model,
    messages,
    temperature,
    max_tokens,
  };

  // DeepSeek supports JSON mode similar to OpenAI
  if (response_format?.type === "json_object") {
    requestBody.response_format = { type: "json_object" };
  }

  const response = await fetch(DEEPSEEK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`DeepSeek API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data;
}

/**
 * Call OpenAI API as fallback
 * @param {Array} messages - Array of message objects with role and content
 * @param {Object} options - Additional options for the API call
 * @returns {Promise<Object>} - API response
 */
async function callOpenAI(messages, options = {}) {
  if (!OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const {
    model = "gpt-4o-mini",
    temperature = 0.7,
    max_tokens = 2000,
    response_format = null,
  } = options;

  const requestOptions = {
    model,
    messages,
    temperature,
    max_tokens,
  };

  // Add response format if specified
  if (response_format) {
    requestOptions.response_format = response_format;
  }

  const completion = await openai.chat.completions.create(requestOptions);
  
  // Transform OpenAI response to match DeepSeek format
  return {
    choices: completion.choices.map(choice => ({
      message: {
        role: choice.message.role,
        content: choice.message.content,
      },
      finish_reason: choice.finish_reason,
    })),
    model: completion.model,
    usage: completion.usage,
  };
}

/**
 * Call LLM with automatic fallback from DeepSeek to OpenAI
 * @param {Array} messages - Array of message objects with role and content
 * @param {Object} options - Additional options for the API call
 * @returns {Promise<Object>} - API response with additional metadata
 */
export async function callLLM(messages, options = {}) {
  let response = null;
  let provider = null;
  let error = null;

  // Try DeepSeek first
  try {
    console.log("🚀 Attempting DeepSeek API call...");
    response = await callDeepSeek(messages, options);
    provider = "deepseek";
    console.log("✅ DeepSeek API call successful");
  } catch (deepseekError) {
    console.warn("⚠️ DeepSeek API failed, falling back to OpenAI:", deepseekError.message);
    error = deepseekError.message;
    
    // Fallback to OpenAI
    try {
      response = await callOpenAI(messages, options);
      provider = "openai";
      console.log("✅ OpenAI fallback successful");
    } catch (openaiError) {
      console.error("❌ OpenAI fallback also failed:", openaiError.message);
      throw new Error(`Both DeepSeek and OpenAI failed. DeepSeek: ${error}, OpenAI: ${openaiError.message}`);
    }
  }

  return {
    response,
    provider,
    fallbackUsed: provider === "openai",
  };
}

/**
 * Extract content from LLM response
 * @param {Object} response - LLM API response
 * @returns {string} - Message content
 */
export function extractContent(response) {
  return response?.choices?.[0]?.message?.content || "";
}

/**
 * Parse JSON response from LLM
 * @param {Object} response - LLM API response
 * @returns {Object} - Parsed JSON object
 */
export function parseJSONResponse(response) {
  const content = extractContent(response);
  try {
    return JSON.parse(content);
  } catch (error) {
    console.error("Failed to parse JSON response:", error);
    return {};
  }
}

/**
 * Create a chat completion with DeepSeek/OpenAI fallback
 * This is a drop-in replacement for openai.chat.completions.create()
 * @param {Object} params - Parameters for the chat completion
 * @returns {Promise<Object>} - Chat completion result
 */
export async function createChatCompletion(params) {
  const { messages, model, temperature, max_tokens, response_format } = params;
  
  const options = {
    model,
    temperature,
    max_tokens,
    response_format,
  };

  const { response, provider, fallbackUsed } = await callLLM(messages, options);
  
  // Return in OpenAI-compatible format
  return {
    choices: response.choices,
    model: response.model,
    usage: response.usage,
    provider, // Additional metadata
    fallbackUsed, // Additional metadata
  };
}

export default {
  callLLM,
  extractContent,
  parseJSONResponse,
  createChatCompletion,
};
