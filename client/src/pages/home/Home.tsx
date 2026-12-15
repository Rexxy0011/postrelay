import Navbar from "@/components/home/Navbar";
import Hero from "@/components/home/Hero";
import Features from "@/components/home/Features";
import HowItWorks from "@/components/home/HowItWorks";
import Testimonials from "@/components/home/Testimonials";
import Support from "@/components/home/Support";
import Pricing from "@/components/home/Pricing";
import CTA from "@/components/home/CTA";
import Footer from "@/components/home/Footer";

export default function Landing() {
    return (
        <div className="min-h-screen bg-[#faf8f5] text-[#162633] font-sans overflow-x-clip">
            <Navbar />
            <Hero />
            <Features />
            <HowItWorks />
            <Testimonials />
            <Support />
            <Pricing />
            <CTA />
            <Footer />
        </div>
    );
}
