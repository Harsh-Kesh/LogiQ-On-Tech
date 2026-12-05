import "./site.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { MotionProvider, ScrollProgress } from "@/components/site/motion";

// Shell for every public page. `.lq` scopes the site styles (site.css) away from the dashboard.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <MotionProvider>
      <div className="lq">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:bg-white focus:px-5 focus:py-3 focus:font-bold focus:text-ink focus:shadow-lg"
        >
          Skip to content
        </a>
        <ScrollProgress />
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </div>
    </MotionProvider>
  );
}
