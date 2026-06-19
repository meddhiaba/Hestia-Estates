import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import CompareBarMount from "@/components/deferred/CompareBarMount";
import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/features/auth/staff";

// Renders the site layout component.
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const staff = await getCurrentStaff();
  if (staff) {
    redirect("/dashboard");
  }
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:border focus:border-border focus:bg-surface focus:px-4 focus:py-3 focus:text-base focus:font-semibold focus:text-foreground focus:shadow-lg"
      >
        Skip to content
      </a>
      <Navbar />
      <main id="main" tabIndex={-1} className="pb-28 sm:pb-16">
        {children}
      </main>
      <CompareBarMount />
      <Footer />
    </div>
  );
}
