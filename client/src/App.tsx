import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "@/layouts/DashboardLayout";
import Home from "@/pages/home/Home";
import Login from "@/pages/home/Login";
import Accounts from "@/pages/dashboard/Accounts";
import Activity from "@/pages/dashboard/Activity";
import AiStudio from "@/pages/dashboard/AiStudio";
import Analytics from "@/pages/dashboard/Analytics";
import Checkout from "@/pages/dashboard/Checkout";
import CreatePost from "@/pages/dashboard/CreatePost";
import Ideas from "@/pages/dashboard/Ideas";
import Overview from "@/pages/dashboard/Overview";
import Posts from "@/pages/dashboard/Posts";
import Settings from "@/pages/dashboard/Settings";

export default function App() {
    return (
        <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/dashboard/checkout" element={<Checkout />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
                <Route index element={<Overview />} />
                <Route path="ideas" element={<Ideas />} />
                <Route path="create" element={<CreatePost />} />
                <Route path="posts" element={<Posts />} />
                <Route path="analytics" element={<Analytics />} />
                <Route path="ai-studio" element={<AiStudio />} />
                <Route path="accounts" element={<Accounts />} />
                <Route path="activity" element={<Activity />} />
                <Route path="settings" element={<Settings />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}
