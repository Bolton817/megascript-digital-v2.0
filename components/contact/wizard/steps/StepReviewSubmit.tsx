"use client";

import React from "react";
import { WizardFormState } from "@/config/wizard/types";
import {
  PRIMARY_SERVICES,
  PRODUCTS,
  CURRENCY_CONFIG,
  TIMELINE_URGENCIES,
  CONSULTATION_MODES,
} from "@/config/wizard/services";
import { MarkdownRenderer } from "../MarkdownRenderer";
import {
  CheckCircle2,
  Edit2,
  Building2,
  Globe,
  Coins,
  Calendar,
  User,
  Mail,
  Phone,
  FileText,
  ShieldCheck,
  ChevronLeft,
  Loader2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface StepReviewSubmitProps {
  formState: WizardFormState;
  onJumpToStep: (stepCategory: string) => void;
  onBack: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  errorMessage: string | null;
}

export function StepReviewSubmit({
  formState,
  onJumpToStep,
  onBack,
  onSubmit,
  isSubmitting,
  errorMessage,
}: StepReviewSubmitProps) {
  const { business, selectedServices, serviceAnswers, materials, budget, contact } =
    formState;

  const currencyConfig =
    CURRENCY_CONFIG[budget.currency] || CURRENCY_CONFIG.KES;
  const budgetLabel =
    currencyConfig.ranges.find((r) => r.value === budget.budgetRange)?.label ||
    budget.budgetRange;
  const timelineLabel =
    TIMELINE_URGENCIES.find((t) => t.value === budget.urgency)?.label ||
    budget.urgency;
  const consultLabel =
    CONSULTATION_MODES.find((c) => c.value === budget.consultationFormat)?.label ||
    budget.consultationFormat;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-primary">
          Final Verification
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
          Review Your Project Enquiry
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
          Please review the details below. You can click “Edit” on any section to revise your answers before submitting.
        </p>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Review Cards Stack */}
      <div className="space-y-4">
        {/* 1. Business Profile */}
        <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface space-y-3">
          <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Business &amp; Market Profile
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStep("business")}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <Edit2 className="w-3 h-3" /> Edit
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block text-[11px]">Brand Name</span>
              <span className="font-bold text-foreground">{business.brandName}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Industry</span>
              <span className="font-semibold text-foreground">{business.industry}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Location</span>
              <span className="font-semibold text-foreground">{business.location}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Audience</span>
              <span className="font-semibold text-foreground uppercase">
                {business.targetAudience}
              </span>
            </div>
          </div>

          {business.briefDescription && (
            <div className="pt-2 border-t border-border/50 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground block mb-1">
                Business Overview:
              </span>
              <p className="line-clamp-2 leading-relaxed">
                {business.briefDescription}
              </p>
            </div>
          )}
        </div>

        {/* 2. Services & Specifications */}
        <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface space-y-3">
          <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Services &amp; Technical Scope
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStep("services")}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <Edit2 className="w-3 h-3" /> Edit
            </button>
          </div>

          {formState.intent === "services" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {selectedServices.map((sid) => {
                  const srv = PRIMARY_SERVICES.find((s) => s.id === sid);
                  return (
                    <span
                      key={sid}
                      className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary font-bold text-xs"
                    >
                      {srv?.name || sid}
                    </span>
                  );
                })}
              </div>

              {/* Service Answers Quick Preview */}
              <div className="space-y-2 pt-1">
                {selectedServices.map((sid) => {
                  const srv = PRIMARY_SERVICES.find((s) => s.id === sid);
                  const answersForSrv = serviceAnswers[sid] || {};
                  const answeredKeys = Object.keys(answersForSrv);
                  if (!srv || answeredKeys.length === 0) return null;

                  return (
                    <div
                      key={sid}
                      className="p-3 rounded-xl bg-surface-subtle border border-border/60 text-xs space-y-1.5"
                    >
                      <span className="font-bold text-foreground block">
                        {srv.shortName} Specifications:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        {srv.questions.map((q) => {
                          const val = answersForSrv[q.id];
                          if (!val || (Array.isArray(val) && val.length === 0)) return null;

                          let displayVal = val;
                          if (Array.isArray(val)) {
                            displayVal = val.join(", ");
                          } else if (q.options) {
                            const opt = q.options.find((o) => o.value === val);
                            if (opt) displayVal = opt.label;
                          }

                          return (
                            <div key={q.id}>
                              <span className="text-muted-foreground block truncate">
                                {q.label}:
                              </span>
                              <span className="font-semibold text-foreground truncate block">
                                {String(displayVal)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-xs">
              <span className="font-bold text-foreground">
                Intent: {formState.intent.toUpperCase()}
              </span>
              {formState.intent === "product" && (
                <p className="text-muted-foreground mt-0.5">
                  Product:{" "}
                  {PRODUCTS.find((p) => p.id === formState.selectedProduct)?.name ||
                    formState.selectedProduct}
                </p>
              )}
            </div>
          )}
        </div>

        {/* 3. Materials, Files & Brief */}
        <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface space-y-3">
          <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Project Materials &amp; Brief
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStep("materials")}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <Edit2 className="w-3 h-3" /> Edit
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block text-[11px]">Attached Files</span>
              <span className="font-bold text-foreground">
                {materials.files?.length || 0} file(s)
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">External Links</span>
              <span className="font-bold text-foreground">
                {materials.externalLinks?.length || 0} link(s)
              </span>
            </div>
          </div>

          {materials.markdownBrief && (
            <div className="pt-2 border-t border-border/50 text-xs">
              <span className="font-semibold text-foreground block mb-1">
                Client Brief Excerpt:
              </span>
              <div className="p-3 rounded-xl bg-surface-subtle border border-border max-h-36 overflow-y-auto">
                <MarkdownRenderer content={materials.markdownBrief} />
              </div>
            </div>
          )}
        </div>

        {/* 4. Budget & Timeline */}
        <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface space-y-3">
          <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-primary" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Investment &amp; Schedule
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStep("budget")}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <Edit2 className="w-3 h-3" /> Edit
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block text-[11px]">Budget Scope</span>
              <span className="font-bold text-foreground">
                {budget.currency} ({budgetLabel})
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Kickoff Urgency</span>
              <span className="font-semibold text-foreground">{timelineLabel}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Consultation Mode</span>
              <span className="font-semibold text-foreground">{consultLabel}</span>
            </div>
          </div>
        </div>

        {/* 5. Contact Details */}
        <div className="p-4 sm:p-5 rounded-2xl border border-border bg-surface space-y-3">
          <div className="flex items-center justify-between border-b border-border/50 pb-2.5">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-primary" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                Contact &amp; Notification
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpToStep("contact")}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
            >
              <Edit2 className="w-3 h-3" /> Edit
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-muted-foreground block text-[11px]">Name &amp; Role</span>
              <span className="font-bold text-foreground">
                {contact.fullName}
                {contact.position ? ` (${contact.position})` : ""}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Email</span>
              <span className="font-medium text-primary">{contact.workEmail}</span>
            </div>
            <div>
              <span className="text-muted-foreground block text-[11px]">Phone</span>
              <span className="font-mono text-foreground font-semibold">
                {contact.phone || "Not provided"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Security & SLA Guarantee Notice */}
      <div className="p-4 rounded-2xl bg-surface-subtle border border-border flex items-center gap-3 text-xs text-muted-foreground">
        <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
        <p className="leading-relaxed">
          Your information is encrypted during transmission. Upon submission, an enquiry reference code (e.g. <span className="font-mono font-bold text-foreground">MSD-2026-XXXX</span>) will be issued and a copy sent to your email with our 24 business hour SLA.
        </p>
      </div>

      {/* Navigation Buttons */}
      <div className="pt-4 flex items-center justify-between border-t border-border">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border bg-surface text-foreground font-semibold text-xs hover:bg-surface-subtle transition-all disabled:opacity-50"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmit}
          className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-primary text-white font-extrabold text-sm hover:bg-primary/95 transition-all shadow-md active:scale-[0.98] disabled:opacity-50 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Logging Enquiry...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4" />
              <span>Submit Project Enquiry</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
