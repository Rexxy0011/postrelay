import { GoogleGenAI } from "@google/genai";
import crypto from "node:crypto";
import { storeMediaBuffer } from "./storage.js";

export type AiMode = "gemini" | "fallback";

export const PRIMARY_TEXT_MODEL = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
export const FAST_BACKUP_MODEL = "gemini-3.5-flash-lite";
export const SECONDARY_BACKUP_MODEL = "gemini-4-hydrogen";
export const PRIMARY_IMAGE_MODEL = (process.env.GEMINI_IMAGE_MODEL || "gemini-nano-banana-2.1").trim();
export const BACKUP_IMAGE_MODEL = "gemini-3.1-flash-lite-image";

export class AiTemporaryUnavailableError extends Error {
    status = 503;
    constructor(message = "Gemini is experiencing a brief traffic spike. Try again in a few seconds (no credit charged).") {
        super(message);
        this.name = "AiTemporaryUnavailableError";
    }
}

// Remember Free-Tier 0-quota or temporarily overloaded models so subsequent calls respond fast
const skippedModelsUntil = new Map<string, number>();

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getApiKey(): string | undefined {
    const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "").trim();
    return key.length > 0 ? key : undefined;
}

export function getAiMode(): AiMode {
    return getApiKey() ? "gemini" : "fallback";
}

export function getAiModel(): string {
    return PRIMARY_TEXT_MODEL;
}

function getClient(): GoogleGenAI | null {
    const apiKey = getApiKey();
    if (!apiKey) return null;
    return new GoogleGenAI({
        apiKey,
        httpOptions: {
            timeout: 22_000,
            retryOptions: { attempts: 1 },
        },
    });
}

async function runGeminiText(
    client: GoogleGenAI,
    params: { input: string; systemInstruction?: string; thinkingLevel?: "low" | "medium" | "high" }
): Promise<{ text: string; modelUsed: string } | null> {
    const now = Date.now();
    const orderedModels = Array.from(
        new Set([PRIMARY_TEXT_MODEL, FAST_BACKUP_MODEL, SECONDARY_BACKUP_MODEL])
    );
    const candidates = orderedModels.filter(
        (m) => m === FAST_BACKUP_MODEL || (skippedModelsUntil.get(m) ?? 0) <= now
    );

    const noLongDashRule = "Never use em-dashes or en-dashes. Use periods, commas, or colons instead.";
    const effectiveSystemInstruction = params.systemInstruction
        ? `${params.systemInstruction} ${noLongDashRule}`
        : noLongDashRule;
    const requestedThinking = params.thinkingLevel ?? "medium";

    for (let i = 0; i < candidates.length; i++) {
        const model = candidates[i];
        const isPrimaryFree = model === FAST_BACKUP_MODEL;
        const maxAttempts = isPrimaryFree ? 4 : 1;
        const timeoutMs = isPrimaryFree ? 22_000 : 10_000;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                const interaction = await client.interactions.create(
                    {
                        model,
                        system_instruction: effectiveSystemInstruction,
                        input: params.input,
                        generation_config: {
                            thinking_level: requestedThinking,
                        },
                        store: false,
                    },
                    { retries: { strategy: "none" }, timeout_ms: timeoutMs }
                );
                const rawText = interaction.output_text?.trim();
                if (rawText) {
                    return { text: stripDashes(rawText), modelUsed: model };
                }
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                const isTransient = /503|high demand|timeout|aborted|overloaded|500|502|504/i.test(msg);

                if (isPrimaryFree && isTransient && attempt < maxAttempts) {
                    console.warn(
                        `[AI] Model ${model} transient error on attempt ${attempt}/${maxAttempts} (${msg}); retrying...`
                    );
                    await sleep(attempt * 700);
                    continue;
                }

                if (/limit:\s*0\b/i.test(msg)) {
                    skippedModelsUntil.set(model, Date.now() + 30 * 60 * 1000);
                } else if (!isPrimaryFree && /429|rate limit/i.test(msg)) {
                    skippedModelsUntil.set(model, Date.now() + 10 * 60 * 1000);
                } else if (!isPrimaryFree && isTransient) {
                    skippedModelsUntil.set(model, Date.now() + 60 * 1000);
                }

                console.warn(
                    `[AI] Model ${model} failed (${msg})${i < candidates.length - 1 ? "; trying next Gemini model..." : ""}`
                );
                break;
            }
        }
    }
    return null;
}

export interface GeneratePostInput {
    prompt: string;
    tone: string;
    platforms: string[];
    includeImage?: boolean;
    brandVoice?: string;
}

export interface GeneratePostOutput {
    content: string;
    hashtags: string[];
    mediaUrl: string | null;
    mediaType: "image" | null;
    providerMode: AiMode;
    modelUsed?: string;
    imageNotice?: string | null;
}

function extractHashtags(text: string): string[] {
    const matches = text.match(/#[A-Za-z0-9_]+/g) || [];
    return Array.from(new Set(matches));
}

function buildFallbackHashtags(prompt: string, platforms: string[]): string[] {
    const stop = new Set([
        "about", "with", "that", "this", "from", "your", "have", "will", "just",
        "post", "create", "write", "make", "social", "media", "launching", "into",
        "more", "their", "they", "what", "when", "where", "which", "would", "could",
    ]);
    const words = prompt
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 4 && !stop.has(w.toLowerCase()));

    const unique = Array.from(new Set(words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()))).slice(0, 4);
    const base = unique.map((w) => `#${w}`);
    const defaults = ["#PostRelay", "#CreatorEconomy", "#GrowthStrategy", "#SocialMedia"];
    if (platforms.includes("linkedin")) defaults.unshift("#Leadership");
    if (platforms.includes("instagram")) defaults.unshift("#VisualStorytelling");
    return Array.from(new Set([...base, ...defaults])).slice(0, 6);
}

function buildFallbackCaption(input: GeneratePostInput): GeneratePostOutput {
    const cleanPrompt = input.prompt.trim().replace(/[.!?]+$/, "");
    const sentenceCase = cleanPrompt.charAt(0).toUpperCase() + cleanPrompt.slice(1);
    const hashtags = buildFallbackHashtags(cleanPrompt, input.platforms);
    const tone = input.tone.toLowerCase();

    let body: string;
    if (tone.includes("creative")) {
        body = `${sentenceCase}.\n\nMost updates get buried in noise, so we kept this one focused on what actually changes your day. Take a look and tell us which detail stands out most to you.`;
    } else if (tone.includes("funny") || tone.includes("witty")) {
        body = `Good news for your calendar: ${cleanPrompt}.\n\nFewer browser tabs, zero midnight scramble, and noticeably more time to do the work you actually enjoy. Drop a reply if you want an early look.`;
    } else if (tone.includes("minimalist")) {
        body = `${sentenceCase}.\n\nSimple setup. Clean results. Available today.`;
    } else if (tone.includes("excited") || tone.includes("casual") || tone.includes("friendly")) {
        body = `Big update from the team: ${cleanPrompt}!\n\nWe spent the past few weeks refining every detail based on your notes, and it is finally ready to try. Let us know what you think in the replies.`;
    } else {
        body = `Sharing our latest update: ${cleanPrompt}.\n\nHere is what we focused on while putting this together:\n• Keeping the workflow straightforward and dependable\n• Cutting out repetitive manual steps each week\n• Building directly around feedback from active teams\n\nWe would love to hear how your team handles this today.`;
    }

    return {
        content: `${body}\n\n${hashtags.join(" ")}`,
        hashtags,
        mediaUrl: null,
        mediaType: null,
        providerMode: "fallback",
        imageNotice: input.includeImage
            ? "AI image generation is unavailable in offline mode. Upload your own images below."
            : null,
    };
}

function buildPlatformGuidance(platforms: string[]): string {
    if (platforms.length === 1) {
        const p = platforms[0];
        if (p === "instagram") {
            return [
                "Format for Instagram: lead with a punchy, scroll-stopping opening line under 110 characters (before the 'more' fold).",
                "Follow with short, airy 1-2 sentence paragraphs and concrete, specific details instead of filler.",
                "Close with a natural next step that fits the topic: for sales or listings, invite serious buyers to DM for inspection or details; for stories, comparisons, or opinions, close with one sharp question that invites real comments.",
                "Add 3-4 focused niche hashtags on a separate final line (never spammy generic tags like #success or #motivation).",
            ].join(" ");
        }
        if (p === "twitter") {
            return "Format for X/Twitter: ultra-sharp, direct, under 260 characters total. Cut all filler. Use at most 1-2 hashtags or zero.";
        }
        if (p === "linkedin") {
            return "Format for LinkedIn: open with a sharp concrete observation or clear offer, use clean line breaks with real specifics, avoid broetry clichés, and end with 2-3 focused hashtags.";
        }
        if (p === "facebook") {
            return "Format for Facebook: warm, direct, easy to scan with concrete facts and a clear closing prompt or DM/contact CTA. 1-3 hashtags max.";
        }
    }
    return `Tailor cleanly for ${platforms.join(", ")}: punchy first line, scannable short paragraphs, concrete specifics, a fitting CTA, and 3-4 focused hashtags at the end.`;
}

async function generateAiImageBuffer(
    client: GoogleGenAI,
    prompt: string,
    aspectRatio: "1:1" | "4:5"
): Promise<{ mediaUrl: string; mediaType: "image" } | { notice: string }> {
    const now = Date.now();
    const candidates = Array.from(new Set([PRIMARY_IMAGE_MODEL, BACKUP_IMAGE_MODEL])).filter(
        (m) => (skippedModelsUntil.get(m) ?? 0) <= now
    );

    if (candidates.length === 0) {
        return {
            notice: "AI image generation requires a paid Gemini API key (Free Tier image quota is 0). Upload your own images below.",
        };
    }

    let sawFreeTierZero = false;
    for (const model of candidates) {
        try {
            const imgInteraction = await client.interactions.create(
                {
                    model,
                    input: `Create a clean, editorial, high-craft visual for a social media post about: ${prompt}. Modern photography or crisp minimalist design, warm lighting, zero garbled text or watermarks.`,
                    response_format: {
                        type: "image",
                        aspect_ratio: aspectRatio,
                    },
                    store: false,
                },
                { retries: { strategy: "none" }, timeout_ms: 35_000 }
            );

            const imgData = imgInteraction.output_image?.data;
            const mimeType = imgInteraction.output_image?.mime_type || "image/png";
            if (imgData) {
                const ext = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : "png";
                const stored = await storeMediaBuffer({
                    buffer: Buffer.from(imgData, "base64"),
                    originalName: `ai-${crypto.randomBytes(6).toString("hex")}.${ext}`,
                    mimeType,
                });
                return { mediaUrl: stored.mediaUrl, mediaType: "image" };
            }
        } catch (imgErr) {
            const msg = imgErr instanceof Error ? imgErr.message : String(imgErr);
            if (/limit:\s*0\b/i.test(msg)) {
                sawFreeTierZero = true;
                skippedModelsUntil.set(model, Date.now() + 30 * 60 * 1000);
            }
            console.warn(`[AI] Image model ${model} failed (${msg})`);
        }
    }

    return {
        notice: sawFreeTierZero
            ? "AI image generation requires billing enabled on your Gemini API key (Free Tier quota is 0). Upload your own images below."
            : "Could not generate an AI image right now. You can upload images below.",
    };
}

export async function generatePostContent(input: GeneratePostInput): Promise<GeneratePostOutput> {
    const client = getClient();
    if (!client) {
        return buildFallbackCaption(input);
    }

    const platforms = input.platforms.length > 0 ? input.platforms : ["instagram", "linkedin"];
    const brandVoice = input.brandVoice?.trim() || "Clear, warm, and direct. Practical insights without hype.";
    const systemPrompt = [
        "You are a senior social media copywriter adapting to whatever niche or goal the user provides (car/property listings, product launches, creator stories, promotions, announcements, tutorials).",
        `Brand Voice DNA: ${brandVoice}`,
        `Requested tone: ${input.tone}.`,
        buildPlatformGuidance(platforms),
        "STRICT CRAFT RULES:",
        "- Stay 100% faithful to the user's actual subject and include every concrete fact from their brief (item/model, year, price, currency, condition, location, offer).",
        "- Never invent unrelated startup/SaaS/workflow talk when the user is selling a product, car, service, or personal story.",
        "- Write like a sharp real human talking to buyers or followers, never like a generic template.",
        "- NEVER open with cliché lead-ins like 'Running a...', 'Here are 3 lessons...', 'Most founders...', 'In today's fast-paced...', 'Excited to share...', 'Sharing our latest update...', or 'Ever wondered...'.",
        "- Start straight inside a scroll-stopping hook, concrete detail, or compelling offer.",
        "- Never use filler buzzwords: game-changer, elevate, unlock, supercharge, streamline, delve, dive in, tapestry, landscape, synergy, hustle.",
        "- Keep sentences crisp, natural, and scannable with clean line breaks.",
        "- Never use em-dashes or en-dashes. Return ONLY the ready-to-publish post text with no preamble, labels, or markdown fences.",
    ].join("\n");

    const result = await runGeminiText(client, {
        systemInstruction: systemPrompt,
        input: `Topic brief:\n${input.prompt}\n\nWrite one genuinely original, high-craft post based on this brief.`,
    });

    const text = result?.text;
    if (!text) {
        throw new AiTemporaryUnavailableError();
    }

    let mediaUrl: string | null = null;
    let mediaType: "image" | null = null;
    let imageNotice: string | null = null;

    if (input.includeImage) {
        const aspectRatio = platforms.includes("instagram") ? "4:5" : "1:1";
        const imgResult = await generateAiImageBuffer(client, input.prompt, aspectRatio);
        if ("mediaUrl" in imgResult) {
            mediaUrl = imgResult.mediaUrl;
            mediaType = imgResult.mediaType;
        } else {
            imageNotice = imgResult.notice;
        }
    }

    const hashtags = extractHashtags(text);
    return {
        content: text,
        hashtags: hashtags.length > 0 ? hashtags : buildFallbackHashtags(input.prompt, input.platforms),
        mediaUrl,
        mediaType,
        providerMode: "gemini",
        modelUsed: result.modelUsed,
        imageNotice,
    };
}

export async function suggestHashtags(topic: string, platforms: string[]): Promise<{ hashtags: string[]; providerMode: AiMode }> {
    const client = getClient();
    if (!client) {
        return { hashtags: buildFallbackHashtags(topic, platforms), providerMode: "fallback" };
    }

    try {
        const result = await runGeminiText(client, {
            thinkingLevel: "low",
            input: `Suggest 8 high-performing, relevant social media hashtags for this post/topic (${platforms.join(", ") || "general"}): "${topic}". Return ONLY space-separated hashtags starting with #.`,
        });
        const parsed = extractHashtags(result?.text || "");
        if (parsed.length > 0) {
            return { hashtags: parsed.slice(0, 8), providerMode: "gemini" };
        }
    } catch (err) {
        console.warn("[AI] Hashtag generation fallback:", err instanceof Error ? err.message : err);
    }

    return { hashtags: buildFallbackHashtags(topic, platforms), providerMode: "fallback" };
}

export async function generateAutoReply(params: {
    commentText: string;
    platform: string;
    tone: string;
    instructions: string;
    postContent?: string | null;
    brandVoice?: string;
}): Promise<{ reply: string; providerMode: AiMode }> {
    const client = getClient();
    if (client) {
        const postContext = params.postContent?.trim()
            ? `\n\nOriginal post being commented on:\n"""${params.postContent.trim()}"""\nUse the real facts, prices, slides, or details from this post to answer accurately.`
            : "";
        const voiceContext = params.brandVoice?.trim() ? ` Brand Voice DNA: ${params.brandVoice.trim()}.` : "";
        const result = await runGeminiText(client, {
            thinkingLevel: "low",
            systemInstruction: `You write concise, natural, human social media comment replies on ${params.platform}. Tone: ${params.tone}.${voiceContext} Directly answer the person's specific question or comment in 1-2 short sentences with zero corporate fluff or canned phrases. Never use em-dashes or en-dashes. Additional instructions: ${params.instructions || "Be helpful and invite further conversation."}. Return only the reply text.`,
            input: `Incoming comment: "${params.commentText}"${postContext}`,
        });
        const text = result?.text;
        if (!text) {
            throw new AiTemporaryUnavailableError();
        }
        return { reply: text, providerMode: "gemini" };
    }

    const tone = params.tone.toLowerCase();
    const reply = tone.includes("professional")
        ? `Thank you for reaching out. We appreciate your comment and would be glad to share more details if you send us a quick message.`
        : tone.includes("witty")
          ? `Appreciate the energy! Thanks for stopping by, and keep an eye out because more updates are on the way.`
          : `Thanks so much for commenting! We really appreciate the support, and we are happy to answer any questions.`;

    return { reply, providerMode: "fallback" };
}

export interface RemixVariant {
    platform: string;
    content: string;
    hashtags: string[];
}

function buildFallbackRemixVariant(platform: string, cleanPrompt: string, tone: string): RemixVariant {
    const capitalized = cleanPrompt.charAt(0).toUpperCase() + cleanPrompt.slice(1);
    const tags = buildFallbackHashtags(cleanPrompt, [platform]);
    const toneHint = tone.toLowerCase();

    if (platform === "twitter") {
        const shortTags = tags.slice(0, 2).join(" ");
        const hook = toneHint.includes("casual")
            ? `Quick update: ${cleanPrompt}.`
            : `${capitalized}.`;
        const body = `${hook}\n\nBuilt to cut the busywork so you can ship faster.\n\n${shortTags}`;
        return { platform, content: body.slice(0, 275), hashtags: tags.slice(0, 2) };
    }

    if (platform === "linkedin") {
        const body = [
            `A quick note on what we've been building: ${cleanPrompt}.`,
            "",
            "Three things we focused on while putting this together:",
            "• Removing repetitive steps so teams stay in flow",
            "• Keeping the experience calm, fast, and reliable",
            "• Shipping based on real feedback from creators",
            "",
            "How is your team handling this today? Curious to hear your workflow.",
            "",
            tags.slice(0, 4).join(" "),
        ].join("\n");
        return { platform, content: body, hashtags: tags.slice(0, 4) };
    }

    if (platform === "instagram") {
        const body = [
            `${capitalized}.`,
            "",
            `Sharing a quick look behind the scenes. Small, consistent updates add up fast when you stick with them every week.`,
            "",
            "Save this for your next launch day and let us know what you are working on below.",
            "",
            tags.slice(0, 5).join(" "),
        ].join("\n");
        return { platform, content: body, hashtags: tags.slice(0, 5) };
    }

    // facebook / default
    const body = [
        `Big update we're excited to share with our community: ${cleanPrompt}.`,
        "",
        `We've been refining every detail so it fits right into your weekly routine. Have you tried anything similar yet? Drop your thoughts in the comments!`,
        "",
        tags.slice(0, 3).join(" "),
    ].join("\n");
    return { platform, content: body, hashtags: tags.slice(0, 3) };
}

export async function remixPostAcrossPlatforms(input: {
    prompt: string;
    tone: string;
    platforms: string[];
    brandVoice?: string;
}): Promise<{ variants: RemixVariant[]; providerMode: AiMode }> {
    const cleanPrompt = input.prompt.trim().replace(/[.!?]+$/, "");
    const platforms = input.platforms.length > 0 ? input.platforms : ["twitter", "linkedin", "instagram"];
    const client = getClient();

    if (client) {
        const systemPrompt = [
            "You are a senior social media copywriter adapting one topic into genuinely original, platform-native drafts for: " +
                platforms.join(", ") +
                ".",
            `Tone: ${input.tone}.`,
            input.brandVoice ? `Brand Voice DNA: ${input.brandVoice}.` : "",
            "Stay 100% faithful to the user's subject and preserve every concrete fact (item/model, year, price, currency, condition, location). Never invent unrelated SaaS/workflow language.",
            "Write like a real human. NEVER open with cliché lead-ins ('Running a...', 'Most founders...', 'Here are 3 lessons...', 'Excited to share...', 'Sharing our latest update...', 'In today's fast-paced...'). Avoid buzzwords (game-changer, elevate, unlock, supercharge, streamline, delve, landscape, hustle). Never use em-dashes or en-dashes.",
            "Rules: twitter must be under 260 characters, sharp and punchy (0-2 hashtags); linkedin should open with a concrete hook and clean line breaks (2-3 specific hashtags); instagram should lead with a scroll-stopping hook under 110 characters, airy short paragraphs, a real closing CTA or question, and 3-4 focused hashtags; facebook should be warm and direct (1-3 hashtags).",
            `Return ONLY a valid JSON object where each key is one of [${platforms.join(", ")}] and each value is the finished post string. No markdown fences.`,
        ]
            .filter(Boolean)
            .join(" ");

        const result = await runGeminiText(client, {
            systemInstruction: systemPrompt,
            input: cleanPrompt,
        });

        if (!result?.text) {
            throw new AiTemporaryUnavailableError();
        }

        try {
            const raw = result.text.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/, "").trim();
            const parsed = JSON.parse(raw) as Record<string, string>;
            const variants: RemixVariant[] = platforms.map((platform) => {
                const text =
                    typeof parsed[platform] === "string" && parsed[platform].trim()
                        ? stripDashes(parsed[platform].trim())
                        : buildFallbackRemixVariant(platform, cleanPrompt, input.tone).content;
                const hashtags = extractHashtags(text);
                return {
                    platform,
                    content: text,
                    hashtags: hashtags.length > 0 ? hashtags : buildFallbackHashtags(cleanPrompt, [platform]),
                };
            });
            return { variants, providerMode: "gemini" };
        } catch (err) {
            console.warn("[AI] Platform remix parse error:", err instanceof Error ? err.message : err);
            throw new AiTemporaryUnavailableError("Could not parse AI remix response. Please click Generate again.");
        }
    }

    return {
        variants: platforms.map((platform) => buildFallbackRemixVariant(platform, cleanPrompt, input.tone)),
        providerMode: "fallback",
    };
}

export async function draftGapFillPost(input: {
    dateIso: string;
    brandVoice: string;
    topicBank: string;
    platforms: string[];
}): Promise<{ content: string; topic: string; providerMode: AiMode }> {
    const topics = input.topicBank
        .split(/[,\n]+/)
        .map((t) => t.trim())
        .filter(Boolean);
    const daySeed = new Date(input.dateIso).getUTCDate() || 1;
    const chosenTopic = topics.length > 0 ? topics[daySeed % topics.length] : "Behind-the-scenes workflow tips";

    const client = getClient();
    if (client) {
        try {
            const result = await runGeminiText(client, {
                systemInstruction: `You are PostRelay's Calendar Gap Autopilot. Write one ready-to-publish post tailored for ${input.platforms.join(", ")} matching this Brand Voice DNA: "${input.brandVoice}". Never use em-dashes or en-dashes. Include 3-4 hashtags. Return ONLY the post text.`,
                input: `Draft a fresh, valuable post about "${chosenTopic}" to fill an open day on the calendar.`,
            });
            const text = result?.text;
            if (text) {
                return { content: text, topic: chosenTopic, providerMode: "gemini" };
            }
        } catch (err) {
            console.warn("[AI] Gap-fill fallback:", err instanceof Error ? err.message : err);
        }
    }

    const tags = buildFallbackHashtags(chosenTopic, input.platforms).slice(0, 4).join(" ");
    const content = `One lesson we keep coming back to on ${chosenTopic.toLowerCase()}:\n\nConsistency beats perfection every single week. Small, steady updates compound far faster than waiting for the "perfect" announcement.\n\nWhat's one habit keeping your workflow calm this week?\n\n${tags}`;
    return { content, topic: chosenTopic, providerMode: "fallback" };
}

export async function rewriteEvergreenPost(input: {
    originalContent: string;
    platforms: string[];
    brandVoice?: string;
}): Promise<{ content: string; providerMode: AiMode }> {
    const client = getClient();
    if (client) {
        try {
            const result = await runGeminiText(client, {
                systemInstruction: [
                    "You are PostRelay's Evergreen Relay rewriter.",
                    "Refresh the following published social post with a new opening hook and fresh phrasing so it feels new to the audience while preserving the core insight and key hashtags.",
                    "Never use em-dashes or en-dashes.",
                    input.brandVoice ? `Brand Voice DNA: ${input.brandVoice}.` : "",
                    `Target platforms: ${input.platforms.join(", ")}. Return ONLY the refreshed post text.`,
                ]
                    .filter(Boolean)
                    .join(" "),
                input: input.originalContent,
            });
            const text = result?.text;
            if (text) {
                return { content: text, providerMode: "gemini" };
            }
        } catch (err) {
            console.warn("[AI] Evergreen rewrite fallback:", err instanceof Error ? err.message : err);
        }
    }

    const tags = extractHashtags(input.originalContent);
    const bodyWithoutTags = input.originalContent.replace(/#[A-Za-z0-9_]+/g, "").trim();
    const firstSentence = bodyWithoutTags.split(/(?<=[.!?])\s+/)[0] || bodyWithoutTags.slice(0, 140);
    const rest = bodyWithoutTags.slice(firstSentence.length).trim();
    const refreshed = [
        `Worth revisiting this week: ${firstSentence}`,
        rest ? `\n${rest}` : "",
        tags.length > 0 ? `\n\n${tags.join(" ")}` : "",
    ]
        .join("")
        .trim();

    return { content: refreshed, providerMode: "fallback" };
}

export interface AudiencePersonaFeedback {
    id: string;
    name: string;
    role: string;
    avatar: string;
    decision: "engage" | "read" | "scroll_past";
    score: number;
    reaction: string;
    suggestion: string;
}

export interface AudiencePreflightReport {
    overallScore: number;
    scores: {
        hook: number;
        scrollStop: number;
        clarity: number;
        replyBait: number;
    };
    verdict: string;
    weakLine: string;
    whyItHurts: string;
    personas: AudiencePersonaFeedback[];
    improvedDraft: string;
    providerMode: AiMode;
}

function clampScore(v: unknown, fallback: number): number {
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(15, Math.min(99, Math.round(n)));
}

function stripDashes(text: string): string {
    return text.replace(/\s*[—–]\s*/g, ", ").trim();
}

function buildFallbackPreflight(content: string, platforms: string[]): AudiencePreflightReport {
    const trimmed = content.trim();
    const lines = trimmed
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean);
    const firstLine = lines[0] || trimmed.slice(0, 90);
    const hasNumber = /\d/.test(trimmed);
    const hasQuestion = /\?/.test(trimmed);
    const hasLineBreaks = lines.length >= 2;
    const isShortHook = firstLine.length <= 95;
    const hasHashtags = /#[A-Za-z0-9_]+/.test(trimmed);

    const hook = Math.min(94, 54 + (isShortHook ? 14 : 0) + (hasNumber ? 12 : 0) + (firstLine.length > 20 ? 8 : 0));
    const scrollStop = Math.min(93, 52 + (hasLineBreaks ? 16 : 0) + (hasNumber ? 12 : 0) + (isShortHook ? 8 : 0));
    const clarity = Math.min(95, 62 + (hasLineBreaks ? 14 : 0) + (trimmed.length >= 60 && trimmed.length <= 650 ? 12 : 0));
    const replyBait = Math.min(92, 48 + (hasQuestion ? 26 : 0) + (hasHashtags ? 6 : 0));
    const overallScore = Math.round((hook * 0.3 + scrollStop * 0.25 + clarity * 0.25 + replyBait * 0.2));

    const verdict =
        overallScore >= 84
            ? "Ready to ship"
            : overallScore >= 70
              ? "Strong draft, minor polish available"
              : "Needs a sharper opening hook";

    const weakLine = !isShortHook
        ? firstLine.slice(0, 110)
        : !hasQuestion
          ? lines[lines.length - 1] || firstLine
          : firstLine;

    const whyItHurts = !isShortHook
        ? "The opening sentence runs long in mobile feeds, so fast scrollers will skip past before the core insight lands."
        : !hasQuestion
          ? "There is no clear prompt or question at the end to invite replies and boost algorithmic distribution."
          : "Adding one concrete proof point or metric will make skeptical readers stop and save this post.";

    const personas: AudiencePersonaFeedback[] = [
        {
            id: "founder",
            name: "Maya Chen",
            role: "Skeptical Founder",
            avatar: "/avatars/avatar-1.jpg",
            decision: hasNumber ? "engage" : "read",
            score: clampScore(hook + (hasNumber ? 6 : -6), 72),
            reaction: hasNumber
                ? "The concrete detail catches my attention. Feels grounded instead of generic marketing."
                : "Sounds reasonable, though I want one concrete number or specific result before I believe it.",
            suggestion: hasNumber
                ? "Lead with the outcome in the very first five words."
                : "Add one specific timeframe, count, or measurable lesson.",
        },
        {
            id: "scroller",
            name: "Marcus Lewis",
            role: "Busy Scroller",
            avatar: "/avatars/avatar-2.jpg",
            decision: isShortHook && hasLineBreaks ? "read" : "scroll_past",
            score: clampScore(scrollStop, 66),
            reaction:
                isShortHook && hasLineBreaks
                    ? "Easy to scan on mobile. The line breaks let me grasp the takeaway in two seconds."
                    : "A bit dense at first glance. I almost kept scrolling before reaching the main point.",
            suggestion: "Keep line 1 punchy under 12 words, followed by blank space before the body.",
        },
        {
            id: "buyer",
            name: "Priya Desai",
            role: "Target Buyer",
            avatar: "/avatars/avatar-3.jpg",
            decision: clarity >= 74 ? "engage" : "read",
            score: clampScore(clarity, 74),
            reaction:
                clarity >= 74
                    ? "Clear takeaway. I immediately understand who this helps and why it matters."
                    : "I see the idea, though I am not sure what I should do next after reading.",
            suggestion: "Spell out the practical benefit in plain English and add a light next step.",
        },
        {
            id: "peer",
            name: "Daniel Brooks",
            role: "Industry Peer",
            avatar: "/avatars/avatar-4.jpg",
            decision: hasQuestion ? "engage" : "scroll_past",
            score: clampScore(replyBait, 64),
            reaction: hasQuestion
                ? "Good conversation starter. I would actually drop my own take in the replies."
                : "Solid thought, though it reads like a broadcast instead of inviting a reply.",
            suggestion: "Close with a direct, easy-to-answer question for your audience.",
        },
    ];

    const bodyNoTags = trimmed.replace(/#[A-Za-z0-9_]+/g, "").trim();
    const existingTags = extractHashtags(trimmed);
    const finalTags = (existingTags.length > 0 ? existingTags : buildFallbackHashtags(trimmed, platforms)).slice(0, 4);
    const shortLead = bodyNoTags.split(/(?<=[.!?])\s+/)[0] || bodyNoTags.slice(0, 100);
    const remainder = bodyNoTags.slice(shortLead.length).trim();

    const draftParts = [shortLead];
    if (remainder) {
        draftParts.push("", remainder);
    }
    if (!hasQuestion) {
        draftParts.push("", "What stands out most to you here?");
    }
    if (finalTags.length > 0) {
        draftParts.push("", finalTags.join(" "));
    }

    const improvedDraft = draftParts
        .filter((part, idx, arr) => !(part === "" && arr[idx - 1] === ""))
        .join("\n")
        .trim();

    return {
        overallScore,
        scores: { hook, scrollStop, clarity, replyBait },
        verdict,
        weakLine,
        whyItHurts,
        personas,
        improvedDraft,
        providerMode: "fallback",
    };
}

export async function runAudienceFocusGroup(input: {
    content: string;
    platforms: string[];
    brandVoice?: string;
}): Promise<AudiencePreflightReport> {
    const cleanContent = input.content.trim();
    const platforms = input.platforms.length > 0 ? input.platforms : ["linkedin", "twitter"];
    const client = getClient();

    if (!client) {
        return buildFallbackPreflight(cleanContent, platforms);
    }

    const systemPrompt = [
        "You are PostRelay's Live Audience Focus Group & Pre-Flight Editor.",
        `Simulate 4 sharp, brutally honest real readers reviewing a draft post meant for: ${platforms.join(", ")}.`,
        input.brandVoice ? `Author Brand Voice DNA: "${input.brandVoice}".` : "",
        "The 4 personas MUST keep these exact ids and names:",
        "1) id='founder', name='Maya Chen', role='Skeptical Reviewer'",
        "2) id='scroller', name='Marcus Lewis', role='Busy Scroller'",
        "3) id='buyer', name='Priya Desai', role='Target Buyer'",
        "4) id='peer', name='Daniel Brooks', role='Niche Peer'",
        "DOMAIN INTELLIGENCE RULES (CRITICAL):",
        "- Adapt every critique to the EXACT topic of the draft. If the draft is a car, real estate, or product sale, judge it like real buyers (flag missing trust details like location, mileage/specs, proof of condition, inspection, or a clear DM/call next step). If it is a story, comparison, or insight, judge originality, tension, and concrete proof.",
        "- Every reaction and suggestion MUST reference specific words, claims, or missing facts from THIS draft.",
        "- NEVER output lazy generic tips like 'keep paragraphs short for mobile', 'add a question at the end to drive comments', 'add a stat', or 'mention how this helps clients' unless genuinely relevant to this specific post.",
        "- Be realistic with scores: sloppy/vague/incomplete drafts score 45-68; solid drafts missing key details score 69-81; genuinely sharp, complete drafts score 82-95.",
        "- The improvedDraft MUST noticeably upgrade the post by fixing the weakLine and persona critiques while staying 100% faithful to the original facts (do not invent fake mileage/locations or unrelated startup talk; use clean bracketed prompts like [Location] only if a critical buyer detail is missing, or tighten copy and add a crisp DM/action CTA).",
        "- Never use em-dashes, en-dashes, or AI cliches ('excited to share', 'game-changer', 'elevate', 'unlock').",
        "Return ONLY valid raw JSON (no markdown fences) matching this exact shape:",
        `{"overallScore":72,"scores":{"hook":68,"scrollStop":65,"clarity":80,"replyBait":62},"verdict":"Short 4-8 word verdict","weakLine":"exact weak phrase copied from the draft","whyItHurts":"1 concrete sentence explaining the exact reader friction","personas":[{"id":"founder","name":"Maya Chen","role":"Skeptical Reviewer","decision":"read","score":70,"reaction":"1 sharp draft-specific sentence","suggestion":"1 specific actionable fix"},{"id":"scroller","name":"Marcus Lewis","role":"Busy Scroller","decision":"scroll_past","score":58,"reaction":"...","suggestion":"..."},{"id":"buyer","name":"Priya Desai","role":"Target Buyer","decision":"engage","score":78,"reaction":"...","suggestion":"..."},{"id":"peer","name":"Daniel Brooks","role":"Niche Peer","decision":"read","score":66,"reaction":"...","suggestion":"..."}],"improvedDraft":"Complete upgraded rewrite ready to publish with hashtags"}`,
    ]
        .filter(Boolean)
        .join("\n");

    const result = await runGeminiText(client, {
        systemInstruction: systemPrompt,
        input: `Evaluate this draft post and produce the JSON report:\n\n${cleanContent}`,
    });

    if (!result?.text) {
        throw new AiTemporaryUnavailableError();
    }

    try {
        const cleanedJson = result.text
            .replace(/^```json\s*/i, "")
            .replace(/^```\s*/i, "")
            .replace(/```$/, "")
            .trim();
        const parsed = JSON.parse(cleanedJson) as Partial<AudiencePreflightReport> & {
            personas?: Array<Partial<AudiencePersonaFeedback>>;
        };

        const avatarMap: Record<string, string> = {
            founder: "/avatars/avatar-1.jpg",
            scroller: "/avatars/avatar-2.jpg",
            buyer: "/avatars/avatar-3.jpg",
            peer: "/avatars/avatar-4.jpg",
        };

        const hook = clampScore(parsed.scores?.hook, 70);
        const scrollStop = clampScore(parsed.scores?.scrollStop, 68);
        const clarity = clampScore(parsed.scores?.clarity, 74);
        const replyBait = clampScore(parsed.scores?.replyBait, 66);
        const overallScore = clampScore(
            parsed.overallScore,
            Math.round(hook * 0.3 + scrollStop * 0.25 + clarity * 0.25 + replyBait * 0.2)
        );

        const fallback = buildFallbackPreflight(cleanContent, platforms);
        const rawPersonas = Array.isArray(parsed.personas) && parsed.personas.length === 4 ? parsed.personas : null;

        const personas: AudiencePersonaFeedback[] = rawPersonas
            ? rawPersonas.map((p, idx) => {
                  const fb = fallback.personas[idx];
                  const id = typeof p.id === "string" && avatarMap[p.id] ? p.id : fb.id;
                  const decision =
                      p.decision === "engage" || p.decision === "read" || p.decision === "scroll_past"
                          ? p.decision
                          : fb.decision;
                  return {
                      id,
                      name: typeof p.name === "string" && p.name.trim() ? p.name.trim() : fb.name,
                      role: typeof p.role === "string" && p.role.trim() ? p.role.trim() : fb.role,
                      avatar: avatarMap[id] || fb.avatar,
                      decision,
                      score: clampScore(p.score, fb.score),
                      reaction:
                          typeof p.reaction === "string" && p.reaction.trim()
                              ? stripDashes(p.reaction)
                              : fb.reaction,
                      suggestion:
                          typeof p.suggestion === "string" && p.suggestion.trim()
                              ? stripDashes(p.suggestion)
                              : fb.suggestion,
                  };
              })
            : fallback.personas;

        return {
            overallScore,
            scores: { hook, scrollStop, clarity, replyBait },
            verdict:
                typeof parsed.verdict === "string" && parsed.verdict.trim()
                    ? stripDashes(parsed.verdict)
                    : fallback.verdict,
            weakLine:
                typeof parsed.weakLine === "string" && parsed.weakLine.trim()
                    ? stripDashes(parsed.weakLine)
                    : fallback.weakLine,
            whyItHurts:
                typeof parsed.whyItHurts === "string" && parsed.whyItHurts.trim()
                    ? stripDashes(parsed.whyItHurts)
                    : fallback.whyItHurts,
            personas,
            improvedDraft:
                typeof parsed.improvedDraft === "string" && parsed.improvedDraft.trim().length > 15
                    ? stripDashes(parsed.improvedDraft)
                    : fallback.improvedDraft,
            providerMode: "gemini",
        };
    } catch (err) {
        console.warn("[AI] Audience Focus Group JSON parse error:", err instanceof Error ? err.message : err);
        throw new AiTemporaryUnavailableError("Could not score draft cleanly right now. Please click Test again (no credit charged).");
    }
}
