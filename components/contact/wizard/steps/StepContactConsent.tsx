"use client";

import React, { useState } from "react";
import Link from "next/link";
import { WizardFormState } from "@/config/wizard/types";
import {
  User,
  Mail,
  Phone,
  Briefcase,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

interface StepContactConsentProps {
  formState: WizardFormState;
  onChangeContact: (contact: Partial<WizardFormState["contact"]>) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepContactConsent({
  formState,
  onChangeContact,
  onBack,
  onNext,
}: StepContactConsentProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const contact = formState.contact;

  const handleContinue = () => {
    if (!contact.fullName.trim() || contact.fullName.trim().length < 2) {
      setErrorMsg("Please enter your full name (minimum 2 characters).");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!contact.workEmail.trim() || !emailRegex.test(contact.workEmail.trim())) {
      setErrorMsg("Please enter a valid work or corporate email address.");
      return;
    }

    if (!contact.privacyConsent) {
      setErrorMsg(
        "You must consent to our Privacy Policy to allow us to process your enquiry."
      );
      return;
    }

    setErrorMsg(null);
    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-primary">
          Discovery Stage 4
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
          Your Contact &amp; Consultation Details
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
          Where should our technology lead send your preliminary technical review and reference code?
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Inputs Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Full Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Full Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
            <input
              type="text"
              value={contact.fullName}
              onChange={(e) => {
                setErrorMsg(null);
                onChangeContact({ fullName: e.target.value });
              }}
              placeholder="e.g. Sarah Mwangi"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
        </div>

        {/* Work Email */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Work Email Address <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
            <input
              type="email"
              value={contact.workEmail}
              onChange={(e) => {
                setErrorMsg(null);
                onChangeContact({ workEmail: e.target.value });
              }}
              placeholder="sarah@yourcompany.com"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
        </div>

        {/* Phone */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Telephone / WhatsApp Number
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
            <input
              type="tel"
              value={contact.phone}
              onChange={(e) => onChangeContact({ phone: e.target.value })}
              placeholder="+254 712 345 678"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-mono"
            />
          </div>
        </div>

        {/* Job Position */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Job Title / Role
          </label>
          <div className="relative">
            <Briefcase className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
            <input
              type="text"
              value={contact.position}
              onChange={(e) => onChangeContact({ position: e.target.value })}
              placeholder="e.g. Managing Director, CTO, Founder"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
        </div>

        {/* Organization Name */}
        <div className="space-y-1.5 sm:col-span-2">
          <label className="block text-xs font-bold text-foreground">
            Company / Organization Legal Name
          </label>
          <div className="relative">
            <Building2 className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
            <input
              type="text"
              value={contact.organization || formState.business.brandName}
              onChange={(e) => onChangeContact({ organization: e.target.value })}
              placeholder="e.g. Acme Enterprises Ltd"
              className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
        </div>
      </div>

      {/* Preferred Communication Channel */}
      <div className="space-y-2 pt-2">
        <label className="block text-xs font-bold text-foreground">
          Preferred Initial Communication Channel
        </label>
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { id: "email", label: "Email Correspondence" },
            { id: "whatsapp", label: "WhatsApp Direct" },
            { id: "phone", label: "Phone Call" },
          ].map((ch) => {
            const isSelected = contact.preferredChannel === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onChangeContact({ preferredChannel: ch.id })}
                className={`p-2.5 rounded-xl border text-center text-xs font-semibold transition-all ${
                  isSelected
                    ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                }`}
              >
                {ch.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compliance & Consents */}
      <div className="space-y-3 pt-2">
        {/* Mandatory Privacy Consent */}
        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-border bg-surface hover:bg-surface-subtle transition-colors cursor-pointer">
          <input
            type="checkbox"
            checked={contact.privacyConsent}
            onChange={(e) => {
              setErrorMsg(null);
              onChangeContact({ privacyConsent: e.target.checked });
            }}
            className="w-4 h-4 rounded text-primary border-border focus:ring-primary mt-0.5"
          />
          <div className="text-xs text-foreground/90 leading-relaxed">
            <span className="font-semibold text-foreground">
              Privacy Policy Consent <span className="text-rose-500">*</span>
            </span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              I consent to MegaScript Digital processing my submitted enquiry, project brief, and contact information per the{" "}
              <Link
                href="/privacy"
                target="_blank"
                className="text-primary hover:underline font-medium"
              >
                Privacy Policy
              </Link>
              . Data is handled with strict confidentiality and never shared with third parties.
            </p>
          </div>
        </label>

        {/* Optional Newsletter Subscription */}
        <label className="flex items-start gap-3 p-3.5 rounded-xl border border-border bg-surface hover:bg-surface-subtle transition-colors cursor-pointer">
          <input
            type="checkbox"
            checked={contact.newsletterConsent}
            onChange={(e) =>
              onChangeContact({ newsletterConsent: e.target.checked })
            }
            className="w-4 h-4 rounded text-primary border-border focus:ring-primary mt-0.5"
          />
          <div className="text-xs text-foreground/90 leading-relaxed">
            <span className="font-semibold text-foreground">
              Subscribe to MegaScript Digital Insights (Optional)
            </span>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Receive concise monthly guides on software architecture, conversion design, and technology leadership in Africa. Unsubscribe anytime with 1 click.
            </p>
          </div>
        </label>
      </div>

      {/* Navigation Buttons */}
      <div className="pt-4 flex items-center justify-between border-t border-border">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface text-foreground font-semibold text-xs hover:bg-surface-subtle transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={handleContinue}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary/95 transition-all shadow-sm active:scale-[0.98]"
        >
          <span>Review Enquiry</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
