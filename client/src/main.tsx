import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "@/context/AuthContext";
import "@/styles/index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
    <BrowserRouter>
        <AuthProvider>
            <App />
            <Toaster
                position="bottom-right"
                containerStyle={{ bottom: 20, right: 20 }}
                gutter={8}
                toastOptions={{
                    duration: 3200,
                    style: {
                        background: "transparent",
                        backdropFilter: "blur(12px)",
                        WebkitBackdropFilter: "blur(12px)",
                        color: "#162633",
                        border: "1px solid rgba(22, 38, 51, 0.15)",
                        borderRadius: "9999px",
                        padding: "8px 16px",
                        fontSize: "13px",
                        fontWeight: 500,
                        boxShadow: "none",
                    },
                    success: {
                        iconTheme: {
                            primary: "#0f6896",
                            secondary: "#ffffff",
                        },
                    },
                    error: {
                        duration: 4200,
                        iconTheme: {
                            primary: "#e11d48",
                            secondary: "#ffffff",
                        },
                    },
                }}
            />
        </AuthProvider>
    </BrowserRouter>
);
