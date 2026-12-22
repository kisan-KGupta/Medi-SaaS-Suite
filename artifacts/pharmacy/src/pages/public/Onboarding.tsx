import { useState } from "react";
import { Link } from "wouter";
import { PublicNavbar } from "@/components/public/PublicNavbar";
import { PublicFooter } from "@/components/public/PublicFooter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { customFetch } from "@workspace/api-client-react";
import {
  User,
  Building,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Sparkles
} from "lucide-react";

export default function Onboarding() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [formData, setFormData] = useState({
    adminName: "",
    email: "",
    pharmacyName: "",
    address: "",
    phone: "",
    planId: "professional",
    notes: "",
  });

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleNext = () => {
    setErrorMsg("");
    if (step === 1) {
      const adminName = formData.adminName.trim();
      const email = formData.email.trim();
      if (!adminName || !email) {
        setErrorMsg("Please fill in your full name and email address.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setErrorMsg("Please enter a valid email address.");
        return;
      }
    }
    setStep((prev) => prev + 1);
  };

  const handleRequestSubmit = async () => {
    setErrorMsg("");
    if (!formData.pharmacyName.trim() || !formData.phone.trim()) {
      setErrorMsg("Please enter your pharmacy name and phone number.");
      return;
    }
    setLoading(true);
    try {
      await customFetch<any>("/api/public/request-pharmacy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ownerName: formData.adminName.trim(),
          email: formData.email.trim(),
          pharmacyName: formData.pharmacyName.trim(),
          address: formData.address.trim(),
          phone: formData.phone.trim(),
          planId: formData.planId,
          notes: formData.notes.trim(),
        }),
      });
      setStep(3);
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.message || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC]">
      <PublicNavbar />

      <div className="flex-1 py-12 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto w-full">
        {/* Progress Bar Header */}
        <div className="mb-10 space-y-4 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#CCFBF1] text-xs font-semibold text-[#0F766E]">
            <Sparkles className="h-3.5 w-3.5" /> 1-Month Free Trial Request
          </div>
          <h1 className="text-3xl font-extrabold text-[#0F172A] tracking-tight sm:text-4xl">
            Request Your Pharmacy Account
          </h1>
          <p className="text-sm text-[#475569]">
            Submit your pharmacy details below. Our admin team will verify your store and send your Login ID &amp; Password for a 1-month free trial.
          </p>

          {/* Stepper Steps */}
          <div className="pt-6 max-w-md mx-auto flex items-center justify-between relative">
            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-[#E2E8F0] -translate-y-1/2 z-0" />

            {[
              { num: 1, label: "Owner Info", icon: User },
              { num: 2, label: "Pharmacy", icon: Building },
              { num: 3, label: "Submitted", icon: CheckCircle2 },
            ].map((s) => {
              const isDone = step > s.num;
              const isCurrent = step === s.num;
              return (
                <div key={s.num} className="relative z-10 flex flex-col items-center">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${
                      isDone
                        ? "bg-[#047857] text-white"
                        : isCurrent
                        ? "bg-[#0F766E] text-white shadow-md ring-4 ring-[#CCFBF1]"
                        : "bg-white border border-[#E2E8F0] text-[#475569]"
                    }`}
                  >
                    <s.icon className="h-4 w-4" />
                  </div>
                  <span className={`text-xs mt-2 font-medium ${isCurrent ? "text-[#0F766E] font-bold" : "text-[#475569]"}`}>
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Form Container Card */}
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 sm:p-10 shadow-lg">
          {errorMsg && (
            <div className="mb-6 p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs font-semibold text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          {/* Step 1: Owner Information */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-bold text-[#0F172A]">Step 1: Owner / Admin Contact</h3>
                <p className="text-xs text-[#475569]">We will send your verified pharmacy Login ID &amp; Password to this email.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Full Name *</label>
                  <Input
                    required
                    placeholder="e.g. Dr. Aarav Sharma"
                    value={formData.adminName}
                    onChange={(e) => handleChange("adminName", e.target.value)}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Email Address *</label>
                  <Input
                    required
                    type="email"
                    placeholder="owner@pharmacy.com"
                    value={formData.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Preferred Plan (1st Month Free)</label>
                  <select
                    value={formData.planId}
                    onChange={(e) => handleChange("planId", e.target.value)}
                    className="mt-1 w-full h-10 rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A]"
                  >
                    <option value="starter">Starter — NPR 1,999/mo after free month</option>
                    <option value="professional">Professional — NPR 3,999/mo after free month</option>
                    <option value="business">Business — NPR 7,999/mo after free month</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <Button onClick={handleNext} className="font-semibold gap-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white">
                  Continue to Pharmacy Details <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Pharmacy Details */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-bold text-[#0F172A]">Step 2: Pharmacy Information</h3>
                <p className="text-xs text-[#475569]">Enter your pharmacy store information for verification and invoice setup.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Pharmacy / Store Name *</label>
                  <Input
                    required
                    placeholder="e.g. Himalayan Care Pharmacy"
                    value={formData.pharmacyName}
                    onChange={(e) => handleChange("pharmacyName", e.target.value)}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Phone Number *</label>
                  <Input
                    required
                    placeholder="+977 9800000000"
                    value={formData.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Address</label>
                  <Input
                    placeholder="Main Street, City"
                    value={formData.address}
                    onChange={(e) => handleChange("address", e.target.value)}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F172A]">Additional Notes (Optional)</label>
                  <Input
                    placeholder="Number of counters or staff"
                    value={formData.notes}
                    onChange={(e) => handleChange("notes", e.target.value)}
                    className="mt-1 border-[#E2E8F0]"
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-between">
                <Button variant="outline" onClick={() => setStep(1)} className="gap-2 rounded-lg border-[#E2E8F0]">
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button
                  onClick={handleRequestSubmit}
                  disabled={loading}
                  className="font-semibold gap-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white"
                >
                  {loading ? "Submitting Request..." : "Submit 1-Month Free Trial Request"} <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Request Submitted */}
          {step === 3 && (
            <div className="text-center py-8 space-y-6">
              <div className="w-16 h-16 rounded-full bg-[#ECFDF5] text-[#047857] mx-auto flex items-center justify-center">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-extrabold text-[#0F172A]">Request Submitted!</h3>
                <p className="text-sm text-[#475569] max-w-md mx-auto">
                  Thank you for requesting <strong>AushadhiOS</strong> for <strong>{formData.pharmacyName}</strong>. Our admin team will verify your details and send your Login ID &amp; Password to <strong>{formData.email}</strong>.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#F0FDFA] border border-[#CCFBF1] text-xs text-[#0F766E] inline-block">
                <div className="flex items-center gap-2 justify-center font-medium">
                  <ShieldCheck className="h-4 w-4 text-[#047857]" /> 1-Month (30-Day) Free Trial Included Upon Activation
                </div>
              </div>

              <div className="pt-4 flex justify-center gap-3">
                <Link href="/login">
                  <Button
                    size="lg"
                    className="font-semibold px-8 gap-2 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white"
                  >
                    Go to Sign In <ArrowRight className="h-5 w-5" />
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <PublicFooter />
    </div>
  );
}
