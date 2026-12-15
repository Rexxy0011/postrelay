import { createRemoteJWKSet, jwtVerify } from "jose";

const FIREBASE_JWKS = createRemoteJWKSet(
    new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

export interface VerifiedFirebaseUser {
    uid: string;
    email: string;
    name: string;
    picture: string | null;
    emailVerified: boolean;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
    if (!projectId) {
        throw new Error("FIREBASE_PROJECT_ID is not configured on the server");
    }

    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
    });

    const uid = typeof payload.sub === "string" ? payload.sub.trim() : "";
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!uid || !email) {
        throw new Error("Firebase token is missing required user identity claims");
    }

    const nameFromClaim = typeof payload.name === "string" ? payload.name.trim() : "";
    const fallbackName = email.split("@")[0] || "PostRelay User";

    return {
        uid,
        email,
        name: nameFromClaim || fallbackName,
        picture: typeof payload.picture === "string" ? payload.picture : null,
        emailVerified: Boolean(payload.email_verified),
    };
}
