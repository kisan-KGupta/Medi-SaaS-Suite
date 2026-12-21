import { Link } from "wouter";
import { Shield, CheckCircle2 } from "lucide-react";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-white text-[#475569] text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-1 space-y-4">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-wordmark.svg"
                alt="AushadhiOS — Pharmacy SaaS ERP"
                className="h-9 w-auto object-contain"
              />
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              A complete cloud ERP for pharmacies — manage billing, inventory, expiry alerts, supplier payments, and real-time analytics in one platform.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#047857] bg-[#ECFDF5] px-2.5 py-1 rounded-md">
              <Shield className="h-3.5 w-3.5" /> Tenant Isolated & Secure
            </div>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider mb-3">Product</h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/features"><span className="hover:text-[#0F766E] cursor-pointer">Fast Billing & POS</span></Link></li>
              <li><Link href="/features"><span className="hover:text-[#0F766E] cursor-pointer">Batch & Expiry Alerts</span></Link></li>
              <li><Link href="/features"><span className="hover:text-[#0F766E] cursor-pointer">Staff Roles & RBAC</span></Link></li>
              <li><Link href="/pricing"><span className="hover:text-[#0F766E] cursor-pointer">Pricing Plans</span></Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider mb-3">Company</h4>
            <ul className="space-y-2 text-xs">
              <li><Link href="/about"><span className="hover:text-[#0F766E] cursor-pointer">About AushadhiOS</span></Link></li>
              <li><Link href="/faq"><span className="hover:text-[#0F766E] cursor-pointer">FAQ</span></Link></li>
              <li><Link href="/contact"><span className="hover:text-[#0F766E] cursor-pointer">Contact & Support</span></Link></li>
              <li><Link href="/login"><span className="hover:text-[#0F766E] cursor-pointer">Sign In</span></Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-[#0F172A] uppercase tracking-wider mb-3">Security & Reliability</h4>
            <ul className="space-y-2 text-xs">
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" /> Multi-Tenant Isolation</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" /> Transactional Stock Control</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" /> Role-Based Access Control</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" /> Automated Audit Logging</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#475569]">
          <p>© {new Date().getFullYear()} AushadhiOS. All rights reserved.</p>
          <p>Built for modern pharmacies in Nepal & beyond.</p>
        </div>
      </div>
    </footer>
  );
}
