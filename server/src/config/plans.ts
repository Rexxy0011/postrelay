export type PlanTier = "starter" | "pro" | "agency";

export interface PlanLimits {
    maxChannels: number | null;
    maxScheduledPostsPerMonth: number | null;
    maxAutoEngageRules: number | null;
    hasPreflight: boolean;
    hasPlatformRemix: boolean;
    hasGapAutopilot: boolean;
    hasEvergreenRelay: boolean;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
    starter: {
        maxChannels: 3,
        maxScheduledPostsPerMonth: 15,
        maxAutoEngageRules: 1,
        hasPreflight: false,
        hasPlatformRemix: false,
        hasGapAutopilot: false,
        hasEvergreenRelay: false,
    },
    pro: {
        maxChannels: null,
        maxScheduledPostsPerMonth: null,
        maxAutoEngageRules: null,
        hasPreflight: true,
        hasPlatformRemix: true,
        hasGapAutopilot: true,
        hasEvergreenRelay: true,
    },
    agency: {
        maxChannels: null,
        maxScheduledPostsPerMonth: null,
        maxAutoEngageRules: null,
        hasPreflight: true,
        hasPlatformRemix: true,
        hasGapAutopilot: true,
        hasEvergreenRelay: true,
    },
};

export function getPlanLimits(plan: PlanTier): PlanLimits {
    return PLAN_LIMITS[plan] ?? PLAN_LIMITS.starter;
}

export function isPaidPlan(plan: PlanTier): boolean {
    return plan === "pro" || plan === "agency";
}
