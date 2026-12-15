/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signInWithPopup,
    signOut,
    updateProfile as updateFirebaseProfile,
} from "firebase/auth";
import { api, getToken, setToken, type User } from "@/services/api";
import { firebaseAuth, googleProvider } from "@/config/firebase";

function friendlyFirebaseError(err: unknown): string {
    const code =
        typeof err === "object" && err !== null && "code" in err
            ? String((err as { code?: unknown }).code || "")
            : "";

    switch (code) {
        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "Invalid email or password. Please check your credentials and try again.";
        case "auth/email-already-in-use":
            return "An account with this email already exists. Try signing in instead.";
        case "auth/weak-password":
            return "Please choose a stronger password (at least 6 characters).";
        case "auth/invalid-email":
            return "Please enter a valid email address.";
        case "auth/popup-closed-by-user":
            return "Google sign-in popup was closed before completing.";
        case "auth/popup-blocked":
            return "Popup was blocked by your browser. Please allow popups for this site and retry.";
        case "auth/unauthorized-domain":
            return "This domain isn't authorized for Firebase OAuth yet. Add it in Firebase Console → Auth → Settings → Authorized domains.";
        case "auth/too-many-requests":
            return "Too many attempts. Please wait a minute and try again.";
        default:
            return err instanceof Error ? err.message : "Authentication failed";
    }
}

interface AuthContextValue {
    user: User | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (name: string, email: string, password: string) => Promise<void>;
    loginWithGoogle: () => Promise<void>;
    sendPasswordReset: (email: string) => Promise<void>;
    loginDemo: () => Promise<void>;
    logout: () => void;
    refreshUser: () => Promise<void>;
    setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(() => Boolean(getToken()));

    const refreshUser = async () => {
        if (!getToken()) {
            setUser(null);
            setLoading(false);
            return;
        }
        try {
            const { user: fetched } = await api.me();
            setUser(fetched);
        } catch {
            setToken(null);
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!getToken()) return;
        let cancelled = false;
        api.me()
            .then(({ user: fetched }) => {
                if (!cancelled) setUser(fetched);
            })
            .catch(() => {
                if (!cancelled) {
                    setToken(null);
                    setUser(null);
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const login = async (email: string, password: string) => {
        const normalized = email.trim().toLowerCase();
        // Keep seeded local demo credentials working seamlessly
        if (normalized === "demo@postrelay.app") {
            const res = await api.login({ email: normalized, password });
            setToken(res.token);
            setUser(res.user);
            return;
        }

        try {
            const cred = await signInWithEmailAndPassword(firebaseAuth, normalized, password);
            const idToken = await cred.user.getIdToken();
            const res = await api.exchangeFirebaseToken({
                idToken,
                displayName: cred.user.displayName || undefined,
            });
            setToken(res.token);
            setUser(res.user);
        } catch (err) {
            throw new Error(friendlyFirebaseError(err), { cause: err });
        }
    };

    const register = async (name: string, email: string, password: string) => {
        const normalized = email.trim().toLowerCase();
        const trimmedName = name.trim();
        try {
            const cred = await createUserWithEmailAndPassword(firebaseAuth, normalized, password);
            if (trimmedName) {
                await updateFirebaseProfile(cred.user, { displayName: trimmedName });
            }
            const idToken = await cred.user.getIdToken(true);
            const res = await api.exchangeFirebaseToken({
                idToken,
                displayName: trimmedName || cred.user.displayName || undefined,
            });
            setToken(res.token);
            setUser(res.user);
        } catch (err) {
            throw new Error(friendlyFirebaseError(err), { cause: err });
        }
    };

    const loginWithGoogle = async () => {
        try {
            const cred = await signInWithPopup(firebaseAuth, googleProvider);
            const idToken = await cred.user.getIdToken();
            const res = await api.exchangeFirebaseToken({
                idToken,
                displayName: cred.user.displayName || undefined,
            });
            setToken(res.token);
            setUser(res.user);
        } catch (err) {
            throw new Error(friendlyFirebaseError(err), { cause: err });
        }
    };

    const sendPasswordReset = async (email: string) => {
        const normalized = email.trim().toLowerCase();
        if (!normalized) {
            throw new Error("Enter your email address above first so we know where to send the reset link.");
        }
        try {
            await sendPasswordResetEmail(firebaseAuth, normalized);
        } catch (err) {
            throw new Error(friendlyFirebaseError(err), { cause: err });
        }
    };

    const loginDemo = async () => {
        const res = await api.loginDemo();
        setToken(res.token);
        setUser(res.user);
    };

    const logout = () => {
        void signOut(firebaseAuth).catch(() => {});
        setToken(null);
        setUser(null);
    };

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                login,
                register,
                loginWithGoogle,
                sendPasswordReset,
                loginDemo,
                logout,
                refreshUser,
                setUser,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
    return ctx;
}
