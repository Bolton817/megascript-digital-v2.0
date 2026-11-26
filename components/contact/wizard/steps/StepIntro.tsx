"use client";

import React from "react";
import { EnquiryIntent, WizardFormState } from "@/config/wizard/types";
import {
  Code2,
  Box,
  Handshake,
  MessageSquare,
  Clock,
  ShieldCheck,
  ChevronRight,
  Layers,
} from "lucide-react";

interface StepIntroProps {
  formState: WizardFormState;
  onChangeIntent: (intent: EnquiryIntent) => void;
  onNext: () => void;
}

export function StepIntro({ formState, onChangeIntent, onNext }: StepIntroProps) {
  const INTENT_OPTIONS: Array<{
    id: EnquiryIntent;
    title: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    tag: string;
  }> = [
    {
      id: "services",
      title: "Custom Engineering & Creative Services",
      description:
        "Websites, scalable web applications, mobile apps, brand identity, video production, or SEO.",
      icon: Code2,
      tag: "Most Popular",
    },
    {
      id: "product",
      title: "Proprietary Software Products",
      description:
        "Fortress Security, LeaseFlow PropTech, UzaDigital Commerce, or FM Scheduler Facility Operations.",
      icon: Box,
      tag: "Ready Solutions",
    },
    {
      id: "partnership",
      title: "Strategic Agency Partnership",
      description:
        "Subcontracting, technical white-labeling, co-development, or enterprise referral agreements.",
      icon: Handshake,
      tag: "B2B Alliance",
    },
    {
      id: "other",
      title: "General Consultation & Scoping",
      description:
        "Early architectural guidance, technical feasibility assessment, or unique technology requirements.",
      icon: MessageSquare,
      tag: "Advisory",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
            <Layers className="w-3.5 h-3.5" /> Smart Enquiry Wizard
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface border border-border text-muted-foreground">
            <Clock className="w-3.5 h-3.5 text-primary" /> ~2-3 Minutes
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
            <ShieldCheck className="w-3.5 h-3.5" /> 24h SLA Guarantee
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight">
          Let’s Scope Your Digital Solution
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
          Welcome to our interactive discovery process. Selecting your project intent ensures we present only relevant questions, evaluate your technical requirements with precision, and provide actionable feedback within 24 business hours.
        </p>
      </div>

      {/* Intent Cards */}
      <div className="space-y-3">
        <label className="block text-xs font-bold uppercase tracking-wider text-foreground">
          What brings you to MegaScript Digital today?
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {INTENT_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = formState.intent === opt.id;

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeIntent(opt.id)}
                className={`p-4 rounded-2xl border text-left transition-all duration-200 relative flex flex-col justify-between ${
                  isSelected
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                    : "border-border bg-surface hover:bg-surface-subtle hover:border-muted-foreground/30"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? "bg-primary text-white"
                          : "bg-surface-subtle text-foreground border border-border"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span
                      className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md ${
                        isSelected
                          ? "bg-primary text-white"
                          : "bg-surface-subtle text-muted-foreground"
                      }`}
                    >
                      {opt.tag}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-foreground">
                    {opt.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {opt.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs">
                  <span
                    className={`font-semibold ${
                      isSelected ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {isSelected ? "Selected" : "Choose this path"}
                  </span>
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                      isSelected
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-surface"
                    }`}
                  >
                    {isSelected && (
                      <span className="w-2 h-2 rounded-full bg-white" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Footer */}
      <div className="pt-4 flex items-center justify-end">
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary text-white font-bold text-sm hover:bg-primary/95 transition-all shadow-sm active:scale-[0.98]"
        >
          <span>Continue</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
