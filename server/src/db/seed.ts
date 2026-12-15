import bcrypt from "bcryptjs";
import { db, newId } from "./database.js";

export const DEMO_EMAIL = "demo@postrelay.app";
export const DEMO_PASSWORD = "demo1234";

export function ensureDemoWorkspace(): string {
    const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(DEMO_EMAIL) as { id: string } | undefined;
    if (existing) return existing.id;

    const userId = newId();
    const passwordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);

    db.prepare(`
        INSERT INTO users (id, name, email, password_hash, plan, ai_credits_used, ai_credits_limit, timezone)
        VALUES (?, ?, ?, ?, 'pro', 14, 200, 'UTC')
    `).run(userId, "Alex Rivera", DEMO_EMAIL, passwordHash);

    const accounts = [
        { platform: "instagram", handle: "postrelay_studio", display_name: "PostRelay Studio", ext: "sim_ig_01" },
        { platform: "linkedin", handle: "PostRelay", display_name: "PostRelay Inc.", ext: "sim_li_01" },
        { platform: "twitter", handle: "@postrelay_hq", display_name: "PostRelay HQ", ext: "sim_x_01" },
    ];

    const insertAccount = db.prepare(`
        INSERT INTO social_accounts (id, user_id, platform, handle, display_name, external_account_id, status)
        VALUES (?, ?, ?, ?, ?, ?, 'connected')
    `);
    for (const acc of accounts) {
        insertAccount.run(newId(), userId, acc.platform, acc.handle, acc.display_name, acc.ext);
    }

    const now = Date.now();
    const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
    const hoursFromNow = (h: number) => new Date(now + h * 3600_000).toISOString();

    const post1Id = newId();
    const post2Id = newId();
    const post3Id = newId();
    const post4Id = newId();
    const post5Id = newId();

    const insertPost = db.prepare(`
        INSERT INTO posts (id, user_id, content, platforms_json, media_url, media_type, scheduled_for, published_at, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertPost.run(
        post1Id,
        userId,
        "Announcing our brand new AI Content Studio inside PostRelay! Generate tailored captions, smart hashtags, and visuals for every channel in seconds.\n\n#PostRelay #SocialMediaAutomation #AI #CreatorTools",
        JSON.stringify(["instagram", "linkedin"]),
        "/samples/img-4.jpg",
        "image",
        hoursAgo(6),
        hoursAgo(6),
        "published",
        hoursAgo(8),
        hoursAgo(6)
    );

    insertPost.run(
        post2Id,
        userId,
        "Consistency beats intensity every single time. Queue a whole week of posts on Monday morning and spend the rest of the week actually talking to your community.\n\n#MarketingTips #Growth #Productivity",
        JSON.stringify(["twitter", "linkedin"]),
        "/samples/img-1.jpg",
        "image",
        hoursAgo(28),
        hoursAgo(28),
        "published",
        hoursAgo(30),
        hoursAgo(28)
    );

    insertPost.run(
        post3Id,
        userId,
        "Behind the scenes of our Q4 product roadmap: smarter scheduling windows, live calendar view, and automated comment replies that sound like your brand.\n\n#BuildInPublic #SaaS #PostRelay",
        JSON.stringify(["twitter", "linkedin", "instagram"]),
        "/samples/img-2.jpg",
        "image",
        hoursFromNow(5),
        null,
        "scheduled",
        hoursAgo(3),
        hoursAgo(3)
    );

    insertPost.run(
        post4Id,
        userId,
        "Weekend creator checklist: 1) Audit top 3 posts from last month 2) Repurpose your best thread into a visual carousel 3) Schedule next week's posts in PostRelay.\n\n#CreatorEconomy #ContentStrategy",
        JSON.stringify(["instagram"]),
        "/samples/img-3.jpg",
        "image",
        hoursFromNow(26),
        null,
        "scheduled",
        hoursAgo(2),
        hoursAgo(2)
    );

    insertPost.run(
        post5Id,
        userId,
        "Drafting our upcoming launch thread covering 5 ways small teams save 10+ hours a week with scheduled cross-posting.",
        JSON.stringify(["twitter"]),
        null,
        null,
        null,
        null,
        "draft",
        hoursAgo(1),
        hoursAgo(1)
    );

    const insertGen = db.prepare(`
        INSERT INTO ai_generations (id, user_id, prompt, content, hashtags_json, media_url, media_type, tone, provider_mode, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertGen.run(
        newId(),
        userId,
        "Launch post for PostRelay AI Content Studio",
        "Announcing our brand new AI Content Studio inside PostRelay! Generate tailored captions, smart hashtags, and visuals for every channel in seconds.\n\n#PostRelay #SocialMediaAutomation #AI #CreatorTools",
        JSON.stringify(["#PostRelay", "#SocialMediaAutomation", "#AI", "#CreatorTools"]),
        "/samples/img-4.jpg",
        "image",
        "Professional",
        "fallback",
        hoursAgo(8)
    );

    insertGen.run(
        newId(),
        userId,
        "Creator tip about batching a week of social posts",
        "Consistency beats intensity every single time. Queue a whole week of posts on Monday morning and spend the rest of the week actually talking to your community.\n\n#MarketingTips #Growth #Productivity",
        JSON.stringify(["#MarketingTips", "#Growth", "#Productivity"]),
        "/samples/img-1.jpg",
        "image",
        "Friendly",
        "fallback",
        hoursAgo(30)
    );

    const insertRule = db.prepare(`
        INSERT INTO ai_rules (id, user_id, name, platform, trigger_type, keywords, reply_tone, instructions, is_active, triggered_count, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertRule.run(
        newId(),
        userId,
        "Pricing & Trial Questions",
        "instagram",
        "comment",
        "price, pricing, cost, free, trial",
        "Friendly",
        "Mention our free Starter plan and 14-day Pro trial, and invite them to check the link in bio.",
        1,
        12,
        hoursAgo(72)
    );

    insertRule.run(
        newId(),
        userId,
        "Welcome New Mentions",
        "twitter",
        "mention",
        "postrelay, scheduler, launch",
        "Witty",
        "Thank them warmly for the shoutout and ask what feature they're most excited about.",
        1,
        7,
        hoursAgo(48)
    );

    insertRule.run(
        newId(),
        userId,
        "LinkedIn Lead Follow-up",
        "linkedin",
        "comment",
        "demo, interested, agency, team",
        "Professional",
        "Offer to send a quick overview of PostRelay Agency workspaces and team collaboration.",
        0,
        3,
        hoursAgo(24)
    );

    const insertAct = db.prepare(`
        INSERT INTO activities (id, user_id, action_type, description, related_post_id, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertAct.run(newId(), userId, "POST_PUBLISHED", "Published post to Instagram & LinkedIn", post1Id, hoursAgo(6));
    insertAct.run(newId(), userId, "AI_RULE_TRIGGERED", "AI rule 'Pricing & Trial Questions' replied to 3 comments", null, hoursAgo(4));
    insertAct.run(newId(), userId, "POST_SCHEDULED", "Scheduled post for Twitter/X, LinkedIn & Instagram", post3Id, hoursAgo(3));
    insertAct.run(newId(), userId, "ACCOUNT_CONNECTED", "Connected Instagram account @postrelay_studio", null, hoursAgo(48));

    return userId;
}
