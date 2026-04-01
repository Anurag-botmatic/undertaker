import { GoogleGenerativeAI } from "@google/generative-ai";
import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const OUTPUT_DIR = "./data/images";

if (!existsSync(OUTPUT_DIR)) {
  mkdirSync(OUTPUT_DIR, { recursive: true });
}

export interface ImageGenRequest {
  prompt: string;
  filename?: string;
}

export interface ImageGenResult {
  filePath: string;
  mimeType: string;
  prompt: string;
}

export async function generateImage(request: ImageGenRequest): Promise<ImageGenResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is required");

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash-image",
    generationConfig: {
      // @ts-expect-error - responseModalities is valid for image generation
      responseModalities: ["TEXT", "IMAGE"],
    },
  });

  const result = await model.generateContent(request.prompt);
  const response = result.response;

  // Extract image from response parts
  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const filename = request.filename || `myvyay_${Date.now()}.png`;
      const filePath = join(OUTPUT_DIR, filename);
      const buffer = Buffer.from(part.inlineData.data!, "base64");
      writeFileSync(filePath, buffer);

      return {
        filePath,
        mimeType: part.inlineData.mimeType || "image/png",
        prompt: request.prompt,
      };
    }
  }

  throw new Error("No image generated in response");
}
