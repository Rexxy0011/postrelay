export type PlatformId = "twitter" | "linkedin" | "facebook" | "instagram";

export interface User {
    id: string;
    name: string;
    email: string;
    plan: "starter" | "pro" | "agency";
    ai_credits_used: number;
    ai_credits_limit: number;
    timezone: string;
    brand_voice?: string;
    topic_bank?: string;
    firebase_uid?: string | null;
    photo_url?: string | null;
    weekly_goal?: number;
    created_at: string;
}

export interface IdeaItem {
    id: string;
    title: string;
    body: string;
    tag: string;
    status: "unassigned" | "todo" | "ready";
    mediaUrl: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ConsistencyDay {
    label: string;
    dateKey: string;
    count: number;
    hasPost: boolean;
    isToday: boolean;
}

export interface ConsistencyStats {
    weeklyGoal: number;
    postsThisWeek: number;
    streakWeeks: number;
    days: ConsistencyDay[];
}

export interface RemixVariant {
    platform: PlatformId;
    content: string;
    hashtags: string[];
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
    id: string;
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
    providerMode: "gemini" | "fallback";
    createdAt: string;
}

export interface CalendarGap {
    dateKey: string;
    label: string;
    suggestedIso: string;
}

export interface SocialAccount {
    id: string;
    platform: PlatformId;
    handle: string;
    display_name: string;
    external_account_id?: string | null;
    has_access_token?: boolean;
    status: "connected" | "paused";
    created_at: string;
    updated_at: string;
}

export interface PublisherCapabilities {
    activeMode: string;
    zernioConfigured: boolean;
    directOAuthEnabled: boolean;
    supportedPlatforms: PlatformId[];
}

export interface PublishResult {
    platform: PlatformId;
    handle: string;
    externalId: string;
    url: string;
    publishedAt: string;
    provider: string;
}

export interface PostItem {
    id: string;
    content: string;
    platforms: PlatformId[];
    mediaUrl: string | null;
    mediaUrls?: string[];
    mediaType: "image" | "video" | null;
    scheduledFor: string | null;
    publishedAt: string | null;
    status: "draft" | "scheduled" | "published" | "failed";
    errorMessage: string | null;
    publishResults: PublishResult[];
    isEvergreen?: boolean;
    recycleIntervalDays?: number;
    recycledFromId?: string | null;
    retryCount?: number;
    nextRetryAt?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface BillingInvoice {
    id: string;
    provider: "stripe" | "cryptomus";
    plan: "pro" | "agency";
    billingCycle: "monthly" | "yearly";
    amountUsd: number;
    currency: string;
    cryptoCurrency: string | null;
    status: "pending" | "paid" | "failed" | "cancelled";
    externalId: string | null;
    checkoutUrl: string | null;
    createdAt: string;
    paidAt: string | null;
}

export interface CryptoCheckoutDetails {
    coin: "USDT" | "BTC" | "ETH" | "SOL";
    network: string;
    address: string;
    cryptoAmount: string;
    expiresAt: string;
}

export interface BillingStatusResponse {
    stripeMode: "live" | "test" | "simulator";
    cryptomusMode: "live" | "simulator";
    currentPlan: "starter" | "pro" | "agency";
    invoices: BillingInvoice[];
}

export interface AnalyticsResponse {
    summary: {
        totalPublished: number;
        totalScheduled: number;
        totalReach: number;
        totalAiAssists: number;
        autoRepliesTriggered: number;
        activeRulesCount: number;
        evergreenRecycled: number;
        estimatedHoursSaved: number;
        deliverySuccessRate: number;
    };
    velocity14d: Array<{
        date: string;
        label: string;
        published: number;
        scheduled: number;
        aiAssists: number;
        estimatedReach: number;
    }>;
    channelBreakdown: Array<{
        platform: PlatformId;
        label: string;
        published: number;
        scheduled: number;
        estimatedReach: number;
    }>;
    queueReliability: {
        mode: "bullmq-redis" | "sqlite-retry-worker";
        succeeded: number;
        retried: number;
        deadLetter: number;
        successRate: number;
    };
    contentMix: {
        totalPosts: number;
        evergreen: number;
        standard: number;
        withMedia: number;
        aiAssisted: number;
    };
}

export interface AiGeneration {
    id: string;
    prompt: string;
    content: string;
    hashtags: string[];
    mediaUrl: string | null;
    mediaType: string | null;
    tone: string;
    providerMode: "gemini" | "fallback";
    modelUsed?: string | null;
    imageNotice?: string | null;
    createdAt: string;
}

export interface AiRuleTargetPost {
    id: string;
    content: string;
    mediaUrl: string | null;
    status: "draft" | "scheduled" | "published" | "failed";
    publishedAt: string | null;
    scheduledFor: string | null;
}

export interface AiRule {
    id: string;
    name: string;
    platform: PlatformId;
    triggerType: "comment" | "mention" | "dm";
    postId: string | null;
    targetPost: AiRuleTargetPost | null;
    keywords: string;
    replyTone: string;
    instructions: string;
    isActive: boolean;
    triggeredCount: number;
    createdAt: string;
}

export interface ActivityItem {
    id: string;
    actionType: string;
    description: string;
    relatedPostId: string | null;
    relatedPostPreview: string | null;
    metadata: Record<string, unknown> | null;
    createdAt: string;
}

export interface DashboardStatsResponse {
    stats: {
        scheduled: number;
        published: number;
        drafts: number;
        failed: number;
        connectedAccounts: number;
        activeRules: number;
        totalGenerations: number;
        totalIdeas?: number;
        aiCreditsUsed: number;
        aiCreditsLimit: number;
    };
    consistency?: ConsistencyStats;
    channelCounts?: Record<string, number>;
    upcomingPosts: Array<{
        id: string;
        content: string;
        platforms: PlatformId[];
        mediaUrl: string | null;
        mediaUrls?: string[];
        scheduledFor: string;
        status: string;
    }>;
    system: {
        aiMode: "gemini" | "fallback";
        publisherMode: string;
        queueMode?: "bullmq-redis" | "sqlite-retry-worker";
        storageMode?: "vercel-blob" | "cloudflare-r2" | "local-disk";
        stripeMode?: "live" | "test" | "simulator";
        cryptomusMode?: "live" | "simulator";
    };
}
