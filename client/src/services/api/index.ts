import { request } from "./http";
import type {
    ActivityItem,
    AiGeneration,
    AiRule,
    AnalyticsResponse,
    AudiencePreflightReport,
    BillingInvoice,
    BillingStatusResponse,
    CalendarGap,
    CryptoCheckoutDetails,
    DashboardStatsResponse,
    IdeaItem,
    PlatformId,
    PostItem,
    PublisherCapabilities,
    RemixVariant,
    SocialAccount,
    User,
} from "@/types/api";

export { ApiError, getToken, setToken } from "./http";
export type * from "@/types/api";

export const api = {
    // Auth & Workspace Profile
    register: (body: { name: string; email: string; password: string }) =>
        request<{ token: string; user: User }>("/api/auth/register", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    login: (body: { email: string; password: string }) =>
        request<{ token: string; user: User }>("/api/auth/login", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    loginDemo: () => request<{ token: string; user: User }>("/api/auth/demo", { method: "POST" }),
    exchangeFirebaseToken: (body: { idToken: string; displayName?: string }) =>
        request<{ token: string; user: User }>("/api/auth/firebase", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    me: () => request<{ user: User }>("/api/auth/me"),
    updateProfile: (body: {
        name?: string;
        timezone?: string;
        plan?: "starter" | "pro" | "agency";
        brandVoice?: string;
        topicBank?: string;
        weeklyGoal?: number;
    }) =>
        request<{ user: User }>("/api/auth/profile", {
            method: "PATCH",
            body: JSON.stringify(body),
        }),

    // Dashboard & Activity
    getDashboardStats: () => request<DashboardStatsResponse>("/api/dashboard/stats"),
    getActivity: (limit = 50) => request<{ activities: ActivityItem[] }>(`/api/activity?limit=${limit}`),

    // Social Accounts & OAuth
    getAccounts: () => request<{ accounts: SocialAccount[]; capabilities?: PublisherCapabilities }>("/api/accounts"),
    getZernioOAuthUrl: (platform: PlatformId) =>
        request<{ authUrl: string; profileId: string }>(`/api/accounts/oauth/zernio/${platform}`),
    syncZernioAccounts: () =>
        request<{ syncedCount: number; accounts: SocialAccount[] }>("/api/accounts/sync-zernio", {
            method: "POST",
        }),
    connectAccount: (body: {
        platform: PlatformId;
        handle: string;
        displayName?: string;
        externalAccountId?: string;
        accessToken?: string;
    }) =>
        request<{ account: SocialAccount }>("/api/accounts", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    updateAccount: (
        id: string,
        body: {
            status?: "connected" | "paused";
            handle?: string;
            displayName?: string;
            externalAccountId?: string;
            accessToken?: string;
        }
    ) =>
        request<{ account: SocialAccount }>(`/api/accounts/${id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),
    disconnectAccount: (id: string) => request<{ deleted: boolean }>(`/api/accounts/${id}`, { method: "DELETE" }),

    // Ideas Board
    getIdeas: () => request<{ ideas: IdeaItem[] }>("/api/ideas"),
    createIdea: (body: {
        title: string;
        body?: string;
        tag?: string;
        status?: "unassigned" | "todo" | "ready";
        mediaUrl?: string | null;
    }) =>
        request<{ idea: IdeaItem }>("/api/ideas", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    updateIdea: (
        id: string,
        body: {
            title?: string;
            body?: string;
            tag?: string;
            status?: "unassigned" | "todo" | "ready";
            mediaUrl?: string | null;
        }
    ) =>
        request<{ idea: IdeaItem }>(`/api/ideas/${id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),
    deleteIdea: (id: string) => request<{ deleted: boolean }>(`/api/ideas/${id}`, { method: "DELETE" }),

    // Posts & Scheduler
    getPosts: (params?: { status?: string; search?: string; channel?: string }) => {
        const qs = new URLSearchParams();
        if (params?.status && params.status !== "all") qs.set("status", params.status);
        if (params?.channel && params.channel !== "all") qs.set("channel", params.channel);
        if (params?.search) qs.set("search", params.search);
        const query = qs.toString();
        return request<{ posts: PostItem[] }>(`/api/posts${query ? `?${query}` : ""}`);
    },
    createPost: (body: {
        content: string;
        platforms: PlatformId[];
        mediaUrl?: string | null;
        mediaUrls?: string[];
        mediaType?: "image" | "video" | null;
        mode: "draft" | "schedule" | "publish_now";
        scheduledFor?: string | null;
        isEvergreen?: boolean;
        recycleIntervalDays?: number;
    }) =>
        request<{ post: PostItem }>("/api/posts", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    updatePost: (
        id: string,
        body: {
            content?: string;
            platforms?: PlatformId[];
            mediaUrl?: string | null;
            mediaUrls?: string[];
            status?: "draft" | "scheduled";
            scheduledFor?: string | null;
            isEvergreen?: boolean;
            recycleIntervalDays?: number;
        }
    ) =>
        request<{ post: PostItem }>(`/api/posts/${id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),
    getPostGaps: (days = 7) => request<{ gaps: CalendarGap[] }>(`/api/posts/gaps?days=${days}`),
    recyclePost: (id: string) =>
        request<{ post: PostItem; providerMode: "gemini" | "fallback" }>(`/api/posts/${id}/recycle`, {
            method: "POST",
        }),
    publishPostNow: (id: string) =>
        request<{ post: PostItem; outcome: { status: string; error?: string } }>(`/api/posts/${id}/publish-now`, {
            method: "POST",
        }),
    retryPost: (id: string) =>
        request<{ post: PostItem; outcome: { status: string; error?: string } }>(`/api/posts/${id}/retry`, {
            method: "POST",
        }),
    deletePost: (id: string) => request<{ deleted: boolean }>(`/api/posts/${id}`, { method: "DELETE" }),

    // Analytics & Billing
    getAnalytics: () => request<AnalyticsResponse>("/api/analytics"),
    getBillingStatus: () => request<BillingStatusResponse>("/api/billing/status"),
    createCheckout: (body: {
        plan: "pro" | "agency";
        billingCycle: "monthly" | "yearly";
        provider: "stripe" | "cryptomus";
        cryptoCurrency?: "USDT" | "BTC" | "ETH" | "SOL";
    }) =>
        request<{
            mode: "live" | "test" | "simulator";
            invoice: BillingInvoice;
            checkoutUrl: string | null;
            cryptoDetails: CryptoCheckoutDetails | null;
        }>("/api/billing/checkout", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    completeTestInvoice: (invoiceId: string) =>
        request<{ invoice: BillingInvoice; user: User }>(`/api/billing/invoices/${invoiceId}/complete-test`, {
            method: "POST",
        }),
    failTestInvoice: (invoiceId: string) =>
        request<{ invoice: BillingInvoice }>(`/api/billing/invoices/${invoiceId}/fail-test`, {
            method: "POST",
        }),
    cancelInvoice: (invoiceId: string) =>
        request<{ invoice: BillingInvoice }>(`/api/billing/invoices/${invoiceId}/cancel`, {
            method: "POST",
        }),

    // AI Studio & Audience Pre-Flight
    getGenerations: () => request<{ generations: AiGeneration[] }>("/api/ai/generations"),
    generatePost: (body: { prompt: string; tone: string; platforms: string[]; includeImage?: boolean }) =>
        request<{ generation: AiGeneration; user: User }>("/api/ai/generate", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    remixPost: (body: { prompt: string; tone: string; platforms: PlatformId[] }) =>
        request<{ variants: RemixVariant[]; providerMode: "gemini" | "fallback"; user: User }>("/api/ai/remix", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    runAudiencePreflight: (body: { content: string; platforms: PlatformId[] }) =>
        request<{ report: AudiencePreflightReport; user: User }>("/api/ai/preflight", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    fillCalendarGap: (body: { dateIso: string; platforms: PlatformId[]; mode?: "draft" | "schedule" }) =>
        request<{ post: PostItem; topic: string; providerMode: "gemini" | "fallback"; user: User }>(
            "/api/ai/fill-gap",
            {
                method: "POST",
                body: JSON.stringify(body),
            }
        ),
    suggestHashtags: (body: { topic: string; platforms: string[] }) =>
        request<{ hashtags: string[]; providerMode: "gemini" | "fallback" }>("/api/ai/hashtags", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    previewReply: (body: {
        ruleId?: string;
        postId?: string | null;
        commentText: string;
        platform: string;
        tone: string;
        instructions: string;
    }) =>
        request<{ reply: string; providerMode: "gemini" | "fallback"; linkedPostUsed?: boolean }>("/api/ai/reply-preview", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    deleteGeneration: (id: string) =>
        request<{ deleted: boolean }>(`/api/ai/generations/${id}`, { method: "DELETE" }),

    // Auto-Engage Rules
    getRules: () => request<{ rules: AiRule[] }>("/api/rules"),
    createRule: (body: {
        name: string;
        platform: PlatformId;
        triggerType: "comment" | "mention" | "dm";
        postId?: string | null;
        keywords: string;
        replyTone: string;
        instructions: string;
    }) =>
        request<{ rule: AiRule }>("/api/rules", {
            method: "POST",
            body: JSON.stringify(body),
        }),
    updateRule: (
        id: string,
        body: {
            name?: string;
            postId?: string | null;
            keywords?: string;
            replyTone?: string;
            instructions?: string;
            isActive?: boolean;
        }
    ) =>
        request<{ rule: AiRule }>(`/api/rules/${id}`, {
            method: "PATCH",
            body: JSON.stringify(body),
        }),
    deleteRule: (id: string) => request<{ deleted: boolean }>(`/api/rules/${id}`, { method: "DELETE" }),

    // Media Uploads
    uploadImage: (file: File) => {
        const formData = new FormData();
        formData.append("file", file);
        return request<{ mediaUrl: string; mediaType: "image"; filename: string }>("/api/uploads", {
            method: "POST",
            body: formData,
        });
    },

    // Newsletter
    subscribeNewsletter: (body: { email: string; source?: string }) =>
        request<{ subscribed: boolean; alreadySubscribed: boolean; email: string }>("/api/newsletter/subscribe", {
            method: "POST",
            body: JSON.stringify(body),
        }),
};
