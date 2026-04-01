import { nanoid } from "nanoid";
import { db, schema } from "../db/index.js";
import { eq } from "drizzle-orm";
import { chat } from "./gemini.js";
import { generateImage } from "./image-gen.js";
import { postToLinkedIn } from "./linkedin.js";
import { broadcast } from "../ws/index.js";

// Content themes for daily rotation
const CONTENT_THEMES = [
  "pain-point: manual expense reports wasting employee time",
  "feature-highlight: WhatsApp-based expense booking",
  "social-proof: how enterprises save 10+ hours/week with AI expense automation",
  "feature-highlight: real-time spend analytics and fraud detection",
  "thought-leadership: future of AI in finance operations",
  "pain-point: expense policy violations and compliance nightmares",
  "feature-highlight: multi-entity multi-country expense management",
  "use-case: field sales teams booking expenses on-the-go via WhatsApp",
  "feature-highlight: ERP integrations (SAP, Oracle, Tally, Zoho)",
  "thought-leadership: why WhatsApp is the next enterprise UI",
  "pain-point: delayed reimbursements killing employee morale",
  "feature-highlight: AI-powered receipt scanning with 99% accuracy",
  "use-case: CFO getting real-time visibility into company spend",
  "social-proof: ROI of switching from manual to AI expense management",
  "feature-highlight: GST/VAT/TDS tax compliance automation",
  "thought-leadership: agentic AI transforming back-office operations",
  "pain-point: spreadsheet-based expense tracking at scale",
  "feature-highlight: offline/low-connectivity support",
  "use-case: finance teams closing books faster with automated reconciliation",
  "thought-leadership: conversational AI replacing enterprise dashboards",
  "feature-highlight: customizable approval workflows",
  "pain-point: lost receipts and missing documentation",
  "social-proof: enterprise-grade security with SOC 2 compliance",
  "use-case: new employee onboarding — submit expenses from day 1 via WhatsApp",
  "feature-highlight: smart categorization and policy engine",
  "thought-leadership: the death of the expense report",
  "pain-point: finance teams drowning in month-end reconciliation",
  "feature-highlight: multi-currency support for global teams",
  "use-case: event/travel expense management simplified",
  "thought-leadership: AI agents as the new finance team members",
];

function getTodaysTheme(): string {
  const dayOfMonth = new Date().getDate();
  return CONTENT_THEMES[dayOfMonth % CONTENT_THEMES.length];
}

export interface PipelineResult {
  runId: string;
  text: string;
  imagePath?: string;
  linkedInResult?: {
    success: boolean;
    postUrl?: string;
    error?: string;
  };
  theme: string;
}

export async function runContentPipeline(agentId: string): Promise<PipelineResult> {
  const agent = await db.query.agents.findFirst({ where: eq(schema.agents.id, agentId) });
  if (!agent) throw new Error("Marketing agent not found");

  const theme = getTodaysTheme();
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  // Create a run record
  const runId = nanoid();
  const now = new Date().toISOString();
  await db.insert(schema.runs).values({
    id: runId,
    workspaceId: agent.workspaceId,
    agentId: agent.id,
    input: `Generate LinkedIn post | Theme: ${theme} | Date: ${today}`,
    status: "running",
    startedAt: now,
    createdAt: now,
  });

  broadcast({ type: "run:started", payload: { runId, agentId }, timestamp: now });

  try {
    // ── Step 1: Generate post text ──────────────────────────────────────
    const textResponse = await chat({
      model: agent.model,
      provider: "gemini",
      systemPrompt: agent.systemPrompt ?? "",
      messages: [
        {
          role: "user",
          content: `Create a LinkedIn post for today (${today}).

Theme: ${theme}

Requirements:
- Write engaging LinkedIn post copy (150-250 words)
- Include a strong hook in the first line
- Use line breaks for readability
- Add 3-5 relevant hashtags at the end
- Include a subtle CTA pointing to myvyay.io
- Tone: professional but conversational, not salesy
- DO NOT use markdown formatting — write plain text suitable for LinkedIn

Brand Voice & Identity (MUST follow):
- Brand: MyVyay 3.0 — "AI-Native Intelligent Expense Management — WhatsApp to ERP"
- Refer to the product as "MyVyay" consistently
- Emphasize the AI-native, agentic AI angle — MyVyay doesn't just automate, it thinks, learns, and decides
- Key differentiators to weave in naturally: WhatsApp-first, zero-touch processing, intelligent compliance, multi-entity/multi-country
- Position MyVyay as the premium, enterprise-grade AI expense platform

Also provide an IMAGE PROMPT on a separate line at the very end, prefixed with "IMAGE_PROMPT:" — describe a professional marketing visual that MUST follow the MyVyay brand aesthetic:
- Dark background (deep navy/charcoal black, hex around #0D0F1A)
- Orange accent color (#FF6B2C) for highlights, buttons, CTAs, and key elements
- White text for headings and body copy
- Include the MyVyay logo: a rounded square icon with an orange "M" monogram, followed by "MyVyay" wordmark in white with the "V" in orange
- Clean, modern UI card elements with subtle dark glassmorphism if showing dashboard/data
- Premium, tech-forward feel — think SaaS hero section aesthetic
- 1200x627px LinkedIn aspect ratio
Be very specific about layout, colors, and composition so the image is on-brand.`,
        },
      ],
      temperature: 0.8,
      maxTokens: 2048,
    });

    const fullOutput = textResponse.content;

    // Split text and image prompt
    const imagePromptMatch = fullOutput.match(/IMAGE_PROMPT:\s*(.+)/s);
    const postText = fullOutput.replace(/IMAGE_PROMPT:\s*.+/s, "").trim();
    const imagePrompt = imagePromptMatch?.[1]?.trim();

    // Record step 1
    await db.insert(schema.runSteps).values({
      id: nanoid(),
      runId,
      stepIndex: 0,
      type: "llm_call",
      input: theme,
      output: postText,
      tokenUsage: JSON.stringify({
        inputTokens: textResponse.inputTokens,
        outputTokens: textResponse.outputTokens,
        totalTokens: textResponse.totalTokens,
      }),
      durationMs: textResponse.durationMs,
      createdAt: new Date().toISOString(),
    });

    // ── Step 2: Generate image ──────────────────────────────────────────
    let imagePath: string | undefined;

    if (imagePrompt) {
      try {
        const imageResult = await generateImage({
          prompt: `Create a professional LinkedIn marketing image for MyVyay 3.0 (AI-native intelligent expense management platform — WhatsApp to ERP).

${imagePrompt}

MANDATORY brand guidelines:
- Background: dark navy/charcoal black (#0D0F1A to #1A1A2E gradient)
- Primary accent: orange (#FF6B2C) for highlights, buttons, key UI elements, and glowing effects
- Text color: white (#FFFFFF) for headings and copy
- Include the MyVyay logo in the bottom-right or top-left corner: a rounded square icon with orange "M" monogram + "MyVyay" wordmark in white (the "V" is orange)
- If showing UI/dashboard elements, use dark glassmorphism cards with subtle borders and orange accent indicators
- Typography: clean sans-serif, modern SaaS aesthetic
- Overall feel: premium, tech-forward, enterprise-grade — similar to a dark-mode SaaS hero section
- Aspect ratio: 1200x627px (LinkedIn landscape)
- Do NOT use generic stock imagery — make it look like a polished brand visual`,
          filename: `myvyay_${new Date().toISOString().slice(0, 10)}.png`,
        });

        imagePath = imageResult.filePath;

        await db.insert(schema.runSteps).values({
          id: nanoid(),
          runId,
          stepIndex: 1,
          type: "tool_call",
          input: imagePrompt,
          output: `Image generated: ${imagePath}`,
          createdAt: new Date().toISOString(),
        });
      } catch (imgErr) {
        console.error("Image generation failed:", imgErr);
        // Continue without image
        await db.insert(schema.runSteps).values({
          id: nanoid(),
          runId,
          stepIndex: 1,
          type: "tool_call",
          input: imagePrompt,
          output: `Image generation failed: ${imgErr instanceof Error ? imgErr.message : String(imgErr)}`,
          createdAt: new Date().toISOString(),
        });
      }
    }

    // ── Step 3: Post to LinkedIn ────────────────────────────────────────
    let linkedInResult: PipelineResult["linkedInResult"];

    // Fetch LinkedIn credentials from settings
    const accessTokenSetting = await db.query.settings.findFirst({ where: eq(schema.settings.key, "linkedin_access_token") });
    const personUrnSetting = await db.query.settings.findFirst({ where: eq(schema.settings.key, "linkedin_person_urn") });

    if (accessTokenSetting?.value && personUrnSetting?.value) {
      linkedInResult = await postToLinkedIn({
        text: postText,
        imagePath,
        authorUrn: personUrnSetting.value,
        accessToken: accessTokenSetting.value,
      });

      await db.insert(schema.runSteps).values({
        id: nanoid(),
        runId,
        stepIndex: 2,
        type: "tool_call",
        input: "Post to LinkedIn",
        output: JSON.stringify(linkedInResult),
        createdAt: new Date().toISOString(),
      });
    } else {
      linkedInResult = { success: false, error: "LinkedIn credentials not configured. Set linkedin_access_token and linkedin_person_urn in Settings." };

      await db.insert(schema.runSteps).values({
        id: nanoid(),
        runId,
        stepIndex: 2,
        type: "tool_call",
        input: "Post to LinkedIn",
        output: "Skipped — LinkedIn credentials not configured",
        createdAt: new Date().toISOString(),
      });
    }

    // ── Complete the run ────────────────────────────────────────────────
    const completedAt = new Date().toISOString();
    const output = JSON.stringify({ text: postText, imagePath, linkedIn: linkedInResult, theme });

    await db.update(schema.runs).set({
      status: "completed",
      output,
      tokenUsage: JSON.stringify({
        inputTokens: textResponse.inputTokens,
        outputTokens: textResponse.outputTokens,
        totalTokens: textResponse.totalTokens,
      }),
      completedAt,
    }).where(eq(schema.runs.id, runId));

    broadcast({ type: "run:completed", payload: { runId, agentId }, timestamp: completedAt });

    return { runId, text: postText, imagePath, linkedInResult, theme };

  } catch (error) {
    const failedAt = new Date().toISOString();
    const errMsg = error instanceof Error ? error.message : String(error);

    await db.update(schema.runs).set({
      status: "failed",
      error: errMsg,
      completedAt: failedAt,
    }).where(eq(schema.runs.id, runId));

    broadcast({ type: "run:failed", payload: { runId, error: errMsg }, timestamp: failedAt });
    throw error;
  }
}
