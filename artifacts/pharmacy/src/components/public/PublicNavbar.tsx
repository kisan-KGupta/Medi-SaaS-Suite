import { Link, useLocation } from "wouter";
import { ArrowRight, Menu, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PublicNavbar() {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { name: "Home", href: "/" },
    { name: "Features", href: "/features" },
    { name: "Pricing", href: "/pricing" },
    { name: "About", href: "/about" },
    { name: "FAQ", href: "/faq" },
    { name: "Contact", href: "/contact" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/">
          <div className="flex items-center gap-2.5 cursor-pointer">
            <img
              src="/logo-wordmark.svg"
              alt="AushadhiOS — Pharmacy SaaS ERP"
              className="h-9 sm:h-10 w-auto object-contain"
            />
          </div>
        </Link>

        {/* Desktop nav links */}
        <nav className="hidden md:flex items-center gap-1.5 text-sm font-medium">
          {navLinks.map((link) => {
            const isActive = location === link.href;
            return (
              <Link key={link.name} href={link.href}>
                <span
                  className={`cursor-pointer px-3 py-1.5 rounded-lg transition-colors duration-150 ${
                    isActive
                      ? "bg-[#CCFBF1] text-[#0F766E] font-semibold"
                      : "text-[#334155] hover:text-[#0F766E] hover:bg-[#F0FDFA]"
                  }`}
                >
                  {link.name}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Action buttons */}
        <div className="hidden md:flex items-center gap-2.5">
          <Link href="/login">
            <Button
              variant="outline"
              className="font-medium rounded-lg border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]"
            >
              Sign In
            </Button>
          </Link>
          <Link href="/register">
            <Button className="font-semibold gap-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] active:bg-[#134E4A] text-white shadow-sm">
              Start Free Trial <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        {/* Mobile menu toggle */}
        <div className="md:hidden flex items-center">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6 text-[#0F172A]" /> : <Menu className="h-6 w-6 text-[#0F172A]" />}
          </Button>
        </div>
      </div>

      {/* Mobile nav menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#E2E8F0] bg-white px-4 pt-2 pb-5 space-y-2">
          <div className="flex flex-col space-y-1">
            {navLinks.map((link) => {
              const isActive = location === link.href;
              return (
                <Link key={link.name} href={link.href} onClick={() => setMobileMenuOpen(false)}>
                  <span
                    className={`block px-3 py-2 rounded-lg text-sm font-medium ${
                      isActive ? "bg-[#CCFBF1] text-[#0F766E] font-semibold" : "text-[#334155] hover:bg-[#F0FDFA]"
                    }`}
                  >
                    {link.name}
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col gap-2">
            <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
              <Button variant="outline" className="w-full justify-center rounded-lg border-[#E2E8F0]">
                Sign In
              </Button>
            </Link>
            <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
              <Button className="w-full justify-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white">
                Start Free Trial <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
