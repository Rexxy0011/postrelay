import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircleIcon,
    ArrowUpRightIcon,
    CheckCircle2Icon,
    ChevronDownIcon,
    ExternalLinkIcon,
    KeyRoundIcon,
    LockIcon,
    PauseIcon,
    PlayIcon,
    PlugIcon,
    PlusIcon,
    RefreshCwIcon,
    Trash2Icon,
} from "lucide-react";
import { PLATFORMS } from "@/config/platforms";
import { getPlanLimits } from "@/config/plans";
import { useAuth } from "@/context/AuthContext";
import { api, type PlatformId, type PublisherCapabilities, type SocialAccount } from "@/services/api";
import { PlatformBadge } from "@/components/ui/PlatformBadge";

export default function Accounts() {
    const { user } = useAuth();
    const planLimits = getPlanLimits(user?.plan);
    const [searchParams, setSearchParams] = useSearchParams();
    const [accounts, setAccounts] = useState<SocialAccount[]>([]);
    const [capabilities, setCapabilities] = useState<PublisherCapabilities | null>(null);
    const [loading, setLoading] = useState(true);
    const [platform, setPlatform] = useState<PlatformId>("twitter");
    const [handle, setHandle] = useState("");
    const [displayName, setDisplayName] = useState("");
    const [externalAccountId, setExternalAccountId] = useState("");
    const [accessToken, setAccessToken] = useState("");
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [connecting, setConnecting] = useState(false);
    const [oauthBusy, setOauthBusy] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        api.getAccounts()
            .then((res) => {
                if (!active) return;
                setAccounts(res.accounts);
                if (res.capabilities) setCapabilities(res.capabilities);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);

    // Automatically sync accounts when redirected back from OAuth
    useEffect(() => {
        if (searchParams.get("oauth") !== "connected") return;
        api.syncZernioAccounts()
            .then((res) => {
                setAccounts(res.accounts);
                const msg = `OAuth complete! Synced ${res.syncedCount} connected ${res.syncedCount === 1 ? "channel" : "channels"}.`;
                setNotice(msg);
                toast.success(msg);
                window.dispatchEvent(new Event("postrelay:workspace-refresh"));
            })
            .catch((err) => {
                const msg = err instanceof Error ? err.message : "Could not sync connected channel";
                setError(msg);
                toast.error(msg);
            })
            .finally(() => {
                setSearchParams({}, { replace: true });
            });
    }, [searchParams, setSearchParams]);

    const handleConnect = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setNotice(null);
        setConnecting(true);
        try {
            const { account } = await api.connectAccount({
                platform,
                handle: handle.trim(),
                displayName: displayName.trim() || undefined,
                externalAccountId: externalAccountId.trim() || undefined,
                accessToken: accessToken.trim() || undefined,
            });
            setAccounts((prev) => [account, ...prev]);
            setHandle("");
            setDisplayName("");
            setExternalAccountId("");
            setAccessToken("");
            toast.success(`Connected ${account.handle}.`);
            window.dispatchEvent(new Event("postrelay:workspace-refresh"));
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not connect account";
            setError(msg);
            toast.error(msg);
        } finally {
            setConnecting(false);
        }
    };

    const handleZernioOAuth = async () => {
        setError(null);
        setNotice(null);
        setOauthBusy(true);
        try {
            const { authUrl } = await api.getZernioOAuthUrl(platform);
            window.location.assign(authUrl);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not launch OAuth flow";
            setError(msg);
            toast.error(msg);
            setOauthBusy(false);
        }
    };

    const handleSyncChannels = async () => {
        setError(null);
        setNotice(null);
        setSyncing(true);
        try {
            const res = await api.syncZernioAccounts();
            setAccounts(res.accounts);
            const msg =
                res.syncedCount > 0
                    ? `Synced ${res.syncedCount} connected ${res.syncedCount === 1 ? "channel" : "channels"}.`
                    : "No connected channels found yet. Click Connect via Live OAuth to link a profile.";
            setNotice(msg);
            if (res.syncedCount > 0) {
                toast.success(msg);
            } else {
                toast("No new connected channels found.");
            }
            window.dispatchEvent(new Event("postrelay:workspace-refresh"));
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Could not sync connected channels";
            setError(msg);
            toast.error(msg);
        } finally {
            setSyncing(false);
        }
    };

    const handleToggle = async (acc: SocialAccount) => {
        const nextStatus = acc.status === "connected" ? "paused" : "connected";
        const { account } = await api.updateAccount(acc.id, { status: nextStatus });
        setAccounts((prev) => prev.map((a) => (a.id === acc.id ? account : a)));
        toast.success(`${acc.handle} ${nextStatus === "connected" ? "resumed" : "paused"}.`);
        window.dispatchEvent(new Event("postrelay:workspace-refresh"));
    };

    const handleDisconnect = async (id: string) => {
        await api.disconnectAccount(id);
        setAccounts((prev) => prev.filter((a) => a.id !== id));
        toast("Social channel disconnected.");
        window.dispatchEvent(new Event("postrelay:workspace-refresh"));
    };

    const oauthReady = Boolean(capabilities?.zernioConfigured || capabilities?.directOAuthEnabled);
    const channelLimitReached =
        planLimits.maxChannels !== null && accounts.length >= planLimits.maxChannels;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="buffer-heading text-3xl font-semibold">Social Accounts</h1>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#edf6fb] text-[#0f6896] border border-[#cde6f5] tabular-nums">
                            {planLimits.maxChannels !== null
                                ? `${accounts.length} / ${planLimits.maxChannels} Free channels`
                                : "Unlimited channels"}
                        </span>
                    </div>
                    <p className="text-sm text-[#5e7180] mt-1">
                        Connect profiles across X/Twitter, LinkedIn, Facebook, and Instagram for unified publishing.
                    </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-end">
                    {!loading && oauthReady && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#d4f7ea] text-[#116b52]">
                            <span className="size-1.5 rounded-full bg-[#116b52]" />
                            Live OAuth Active
                        </span>
                    )}
                    <button
                        type="button"
                        disabled={syncing}
                        onClick={() => void handleSyncChannels()}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-white border border-[#dce6ee] text-[#3d4e5c] hover:text-[#162633] hover:border-[#8ce0ff] transition-colors disabled:opacity-50"
                    >
                        <RefreshCwIcon className={`size-3.5 ${syncing ? "animate-spin" : ""}`} />
                        Sync Channels
                    </button>
                </div>
            </div>

            {notice && (
                <div className="flex items-center gap-2 rounded-xl bg-[#d4f7ea] border border-[#a8e9d2] px-4 py-3 text-sm text-[#116b52]">
                    <CheckCircle2Icon className="size-4 shrink-0" />
                    <span>{notice}</span>
                </div>
            )}

            {error && (
                <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
                    <AlertCircleIcon className="size-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                    onSubmit={handleConnect}
                    className="lg:col-span-5 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-6 space-y-4"
                >
                    <div className="flex items-center gap-2">
                        <PlugIcon className="size-4.5 text-[#0f6896]" />
                        <h2 className="buffer-heading text-xl font-semibold">Connect a Channel</h2>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        {PLATFORMS.map((p) => {
                            const Icon = p.icon;
                            const active = platform === p.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => setPlatform(p.id as PlatformId)}
                                    className={`flex items-center gap-2 p-3 rounded-xl border text-left text-xs font-medium transition-all ${
                                        active
                                            ? "border-[#0f6896] bg-[#edfaff] text-[#0f6896]"
                                            : "border-[#d9e4ec] text-[#3d4e5c] hover:border-[#8eb0c7]"
                                    }`}
                                >
                                    <Icon className="size-4 shrink-0" />
                                    <span>{p.name.split(" /")[0]}</span>
                                </button>
                            );
                        })}
                    </div>

                    {channelLimitReached && (
                        <div className="rounded-xl bg-[#f3f7fa] border border-[#cde0ee] p-3.5 space-y-2.5">
                            <div className="flex items-start gap-2 text-xs text-[#3d4e5c]">
                                <LockIcon className="size-3.5 text-[#5e7180] shrink-0 mt-0.5" />
                                <span>
                                    Starter (Free) allows up to {planLimits.maxChannels} social channels. Upgrade to Pro
                                    for unlimited channels.
                                </span>
                            </div>
                            <Link
                                to="/dashboard/settings#billing"
                                className="w-full inline-flex items-center justify-center gap-1.5 bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold py-2 rounded-full transition-colors"
                            >
                                <span>Upgrade to Pro</span>
                                <ArrowUpRightIcon className="size-3.5 text-[#8ce0ff]" />
                            </Link>
                        </div>
                    )}

                    {/* One-click Live OAuth Connect via Zernio */}
                    <button
                        type="button"
                        disabled={oauthBusy || channelLimitReached}
                        onClick={() => void handleZernioOAuth()}
                        className="w-full inline-flex items-center justify-center gap-2 bg-[#162633] hover:bg-[#0f6896] text-white text-xs font-semibold py-2.5 px-4 rounded-full transition-colors disabled:opacity-50"
                    >
                        <ExternalLinkIcon className="size-3.5 text-[#8ce0ff]" />
                        {oauthBusy
                            ? "Launching OAuth..."
                            : `Connect ${platform === "twitter" ? "X" : platform.charAt(0).toUpperCase() + platform.slice(1)} via Live OAuth`}
                    </button>

                    <div className="relative flex items-center py-0.5">
                        <div className="flex-1 border-t border-[#e4edf3]" />
                        <span className="px-2.5 text-[11px] text-[#7c92a2]">or add handle manually</span>
                        <div className="flex-1 border-t border-[#e4edf3]" />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Account Handle</label>
                        <input
                            type="text"
                            required
                            value={handle}
                            onChange={(e) => setHandle(e.target.value)}
                            placeholder={platform === "twitter" ? "@yourbrand" : "yourbrand"}
                            className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896]"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-medium text-[#3d4e5c] mb-1">Display Name (optional)</label>
                        <input
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Your Brand Official"
                            className="w-full rounded-xl border border-[#d9e4ec] bg-[#f3f7fa] px-3.5 py-2.5 text-sm text-[#162633] outline-[#0f6896]"
                        />
                    </div>

                    {/* Optional External Channel ID / Access Token */}
                    <div>
                        <button
                            type="button"
                            onClick={() => setShowAdvanced((v) => !v)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0f6896] hover:underline"
                        >
                            <KeyRoundIcon className="size-3.5" />
                            <span>Advanced Connection Details (optional)</span>
                            <ChevronDownIcon
                                className={`size-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                            />
                        </button>

                        {showAdvanced && (
                            <div className="mt-2.5 space-y-2.5 rounded-xl bg-[#f3f7fa] border border-[#dce6ee] p-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-[#3d4e5c] mb-1">
                                        External Channel ID (Page ID, Profile ID, or LinkedIn URN)
                                    </label>
                                    <input
                                        type="text"
                                        value={externalAccountId}
                                        onChange={(e) => setExternalAccountId(e.target.value)}
                                        placeholder="acc_xxx or urn:li:person:..."
                                        className="w-full rounded-lg border border-[#d9e4ec] bg-white px-3 py-2 text-xs text-[#162633] outline-[#0f6896]"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-[#3d4e5c] mb-1">
                                        Access Token (optional)
                                    </label>
                                    <input
                                        type="password"
                                        value={accessToken}
                                        onChange={(e) => setAccessToken(e.target.value)}
                                        placeholder="Paste OAuth 2.0 bearer token"
                                        className="w-full rounded-lg border border-[#d9e4ec] bg-white px-3 py-2 text-xs text-[#162633] outline-[#0f6896]"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={connecting || channelLimitReached}
                        className="w-full inline-flex items-center justify-center gap-1.5 bg-[#8ce0ff] hover:bg-[#64d2ff] text-[#162633] text-sm font-semibold py-2.5 rounded-full disabled:opacity-50"
                    >
                        <PlusIcon className="size-4" />
                        {channelLimitReached
                            ? "Free Channel Limit Reached"
                            : connecting
                              ? "Connecting..."
                              : "Connect Account"}
                    </button>

                    <p className="text-[11px] text-[#5e7180] leading-relaxed">
                        Authorize a profile with <strong>Live OAuth</strong> for automated publishing, or add a handle manually to plan and preview your schedule.
                    </p>
                </form>

                <div className="lg:col-span-7 space-y-3">
                    {loading ? (
                        <div className="h-36 bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 animate-pulse" />
                    ) : accounts.length === 0 ? (
                        <div className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-10 text-center text-sm text-[#5e7180]">
                            No social accounts connected yet. Connect your first profile on the left!
                        </div>
                    ) : (
                        accounts.map((acc) => (
                            <div
                                key={acc.id}
                                className="bg-[#fbfdfe] rounded-2xl border border-[#d9e4ec]/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#8ce0ff] transition-colors"
                            >
                                <div className="space-y-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <PlatformBadge platform={acc.platform} />
                                        <span
                                            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full ${
                                                acc.status === "connected"
                                                    ? "bg-[#d4f7ea] text-[#116b52]"
                                                    : "bg-[#e9f0f5] text-[#5e7180]"
                                            }`}
                                        >
                                            <CheckCircle2Icon className="size-3" />
                                            {acc.status === "connected" ? "Connected" : "Paused"}
                                        </span>
                                        {acc.has_access_token && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#edf6fb] text-[#0f6896]">
                                                <KeyRoundIcon className="size-2.5" />
                                                OAuth Token
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-sm font-semibold text-[#162633]">
                                        {acc.display_name}{" "}
                                        <span className="font-normal text-[#5e7180]">({acc.handle})</span>
                                    </div>
                                    {acc.external_account_id &&
                                        !acc.external_account_id.startsWith("ext_") &&
                                        !acc.external_account_id.startsWith("sim_") && (
                                            <div className="text-[11px] font-mono text-[#7c92a2]">
                                                ID: {acc.external_account_id}
                                            </div>
                                        )}
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => void handleToggle(acc)}
                                        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full border border-[#d9e4ec] text-[#3d4e5c] hover:bg-[#f3f7fa]"
                                    >
                                        {acc.status === "connected" ? (
                                            <>
                                                <PauseIcon className="size-3" /> Pause
                                            </>
                                        ) : (
                                            <>
                                                <PlayIcon className="size-3" /> Resume
                                            </>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleDisconnect(acc.id)}
                                        className="inline-flex items-center gap-1 text-xs font-medium px-3 py-1.5 rounded-full text-rose-600 hover:bg-rose-50"
                                    >
                                        <Trash2Icon className="size-3.5" /> Disconnect
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
