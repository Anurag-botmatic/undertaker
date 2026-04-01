import { GoogleGenerativeAI, type GenerateContentResult } from "@google/generative-ai";
import type { LLMProvider } from "@undertaker/shared";

export interface LLMMessage {
  role: "user" | "model";
  content: string;
}

export interface LLMRequest {
  model: string;
  provider: LLMProvider;
  systemPrompt?: string;
  messages: LLMMessage[];
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  topK?: number;
}

export interface LLMResponse {
  content: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  model: string;
  durationMs: number;
}

let genAI: GoogleGenerativeAI | null = null;

function getGenAI(): GoogleGenerativeAI {
  if (!genAI) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    genAI = new GoogleGenerativeAI(apiKey);
  }
  return genAI;
}

export async function chat(request: LLMRequest): Promise<LLMResponse> {
  const start = Date.now();
  const ai = getGenAI();

  const model = ai.getGenerativeModel({
    model: request.model,
    systemInstruction: request.systemPrompt,
    generationConfig: {
      temperature: request.temperature,
      maxOutputTokens: request.maxTokens,
      topP: request.topP,
      topK: request.topK,
    },
  });

  const history = request.messages.slice(0, -1).map((m) => ({
    role: m.role,
    parts: [{ text: m.content }],
  }));

  const lastMessage = request.messages[request.messages.length - 1];

  const chatSession = model.startChat({ history });
  const result: GenerateContentResult = await chatSession.sendMessage(lastMessage.content);

  const response = result.response;
  const text = response.text();
  const usage = response.usageMetadata;

  return {
    content: text,
    inputTokens: usage?.promptTokenCount ?? 0,
    outputTokens: usage?.candidatesTokenCount ?? 0,
    totalTokens: usage?.totalTokenCount ?? 0,
    model: request.model,
    durationMs: Date.now() - start,
  };
}

export async function generate(request: LLMRequest): Promise<LLMResponse> {
  const start = Date.now();
  const ai = getGenAI();

  const model = ai.getGenerativeModel({
    model: request.model,
    systemInstruction: request.systemPrompt,
    generationConfig: {
      temperature: request.temperature,
      maxOutputTokens: request.maxTokens,
      topP: request.topP,
      topK: request.topK,
    },
  });

  const prompt = request.messages.map((m) => m.content).join("\n\n");
  const result = await model.generateContent(prompt);

  const response = result.response;
  const text = response.text();
  const usage = response.usageMetadata;

  return {
    content: text,
    inputTokens: usage?.promptTokenCount ?? 0,
    outputTokens: usage?.candidatesTokenCount ?? 0,
    totalTokens: usage?.totalTokenCount ?? 0,
    model: request.model,
    durationMs: Date.now() - start,
  };
}
