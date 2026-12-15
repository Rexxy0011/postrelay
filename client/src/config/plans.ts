export type PlanTier = "starter" | "pro" | "agency";

export interface PlanLimits {
    label: string;
    shortLabel: string;
    aiCredits: number;
    maxChannels: number | null;
    maxScheduledPostsPerMonth: number | null;
    maxAutoEngageRules: number | null;
    hasPreflight: boolean;
    hasPlatformRemix: boolean;
    hasGapAutopilot: boolean;
    hasEvergreenRelay: boolean;
    hasStudioTeam: boolean;
    teamSeats: number;
}

export const PLAN_LIMITS: Record<PlanTier, PlanLimits> = {
    starter: {
        label: "Starter (Free)",
        shortLabel: "Starter",
        aiCredits: 25,
        maxChannels: 3,
        maxScheduledPostsPerMonth: 15,
        maxAutoEngageRules: 1,
        hasPreflight: false,
        hasPlatformRemix: false,
        hasGapAutopilot: false,
        hasEvergreenRelay: false,
        hasStudioTeam: false,
        teamSeats: 1,
    },
    pro: {
        label: "Pro",
        shortLabel: "Pro",
        aiCredits: 200,
        maxChannels: null,
        maxScheduledPostsPerMonth: null,
        maxAutoEngageRules: null,
        hasPreflight: true,
        hasPlatformRemix: true,
        hasGapAutopilot: true,
        hasEvergreenRelay: true,
        hasStudioTeam: false,
        teamSeats: 1,
    },
    agency: {
        label: "Studio",
        shortLabel: "Studio",
        aiCredits: 2000,
        maxChannels: null,
        maxScheduledPostsPerMonth: null,
        maxAutoEngageRules: null,
        hasPreflight: true,
        hasPlatformRemix: true,
        hasGapAutopilot: true,
        hasEvergreenRelay: true,
        hasStudioTeam: true,
        teamSeats: 5,
    },
};

export function getPlanLimits(plan: PlanTier | undefined | null): PlanLimits {
    if (plan === "pro") return PLAN_LIMITS.pro;
    if (plan === "agency") return PLAN_LIMITS.agency;
    return PLAN_LIMITS.starter;
}

export function isPaidPlan(plan: PlanTier | undefined | null): boolean {
    return plan === "pro" || plan === "agency";
}
