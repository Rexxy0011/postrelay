export interface Web3FormsDeliveryResult {
    delivered: boolean;
    mode: "web3forms" | "local";
    reason?: string;
}

export function getWeb3FormsKey(): string {
    return (import.meta.env.VITE_WEB3FORMS_KEY || "").trim();
}

export function isWeb3FormsConfigured(): boolean {
    return getWeb3FormsKey().length > 0;
}

export async function sendNewsletterWeb3Forms(params: {
    email: string;
    source?: string;
}): Promise<Web3FormsDeliveryResult> {
    const accessKey = getWeb3FormsKey();
    if (!accessKey) {
        return {
            delivered: false,
            mode: "local",
            reason: "VITE_WEB3FORMS_KEY not configured in .env",
        };
    }

    const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
        },
        body: JSON.stringify({
            access_key: accessKey,
            subject: "New PostRelay Newsletter Subscriber",
            from_name: "PostRelay",
            email: params.email,
            source: params.source || "PostRelay CTA Newsletter",
            message: `New newsletter subscriber: ${params.email} (via ${params.source || "PostRelay CTA"})`,
        }),
    });

    const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string };
    if (!res.ok || !data.success) {
        throw new Error(data.message || `Web3Forms submission failed (${res.status})`);
    }

    return { delivered: true, mode: "web3forms" };
}
