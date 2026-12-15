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
                position="top-right"
                gutter={10}
                toastOptions={{
                    duration: 3600,
                    style: {
                        background: "#162633",
                        color: "#fbfdfe",
                        border: "1px solid rgba(140, 224, 255, 0.22)",
                        borderRadius: "14px",
                        padding: "11px 16px",
                        fontSize: "13px",
                        fontWeight: 500,
                        boxShadow: "0 18px 40px -18px rgba(22, 38, 51, 0.45)",
                    },
                    success: {
                        iconTheme: {
                            primary: "#8ce0ff",
                            secondary: "#162633",
                        },
                    },
                    error: {
                        duration: 4500,
                        iconTheme: {
                            primary: "#fb7185",
                            secondary: "#162633",
                        },
                    },
                }}
            />
        </AuthProvider>
    </BrowserRouter>
);
