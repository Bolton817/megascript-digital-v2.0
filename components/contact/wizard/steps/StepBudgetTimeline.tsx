"use client";

import React from "react";
import { CurrencyCode, WizardFormState } from "@/config/wizard/types";
import {
  CURRENCY_CONFIG,
  TIMELINE_URGENCIES,
  CONSULTATION_MODES,
} from "@/config/wizard/services";
import {
  Coins,
  Calendar,
  Clock,
  Video,
  Info,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";

interface StepBudgetTimelineProps {
  formState: WizardFormState;
  onChangeBudget: (budget: Partial<WizardFormState["budget"]>) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepBudgetTimeline({
  formState,
  onChangeBudget,
  onBack,
  onNext,
}: StepBudgetTimelineProps) {
  const budget = formState.budget;
  const currentCurrencyConfig = CURRENCY_CONFIG[budget.currency] || CURRENCY_CONFIG.KES;

  const handleCurrencyChange = (curr: CurrencyCode) => {
    const newConfig = CURRENCY_CONFIG[curr] || CURRENCY_CONFIG.KES;
    const defaultRange = newConfig.ranges[1]?.value || newConfig.ranges[0].value;
    onChangeBudget({
      currency: curr,
      budgetRange: defaultRange,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-primary">
          Discovery Stage 3
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
          Budget, Timeline &amp; Consultation
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
          Sharing your anticipated investment parameters and preferred schedule allows our architects to recommend the most suitable tech stack and engineering cadence.
        </p>
      </div>

      {/* 1. Currency & Budget Ranges */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label className="block text-xs font-bold text-foreground">
            Anticipated Investment Range
          </label>
          {/* Currency Pills */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border self-start sm:self-auto">
            {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => handleCurrencyChange(curr)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                  budget.currency === curr
                    ? "bg-primary text-white shadow-xs"
                    : "text-muted-foreground hover:text-foreground hover:bg-surface-subtle"
                }`}
              >
                {curr}
              </button>
            ))}
          </div>
        </div>

        {/* Budget Range Radio Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {currentCurrencyConfig.ranges.map((range) => {
            const isSelected = budget.budgetRange === range.value;
            return (
              <button
                key={range.value}
                type="button"
                onClick={() => onChangeBudget({ budgetRange: range.value })}
                className={`p-3 rounded-xl border text-left text-xs font-medium transition-all flex items-center justify-between ${
                  isSelected
                    ? "border-primary bg-primary/5 text-primary font-bold ring-1 ring-primary shadow-xs"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                }`}
              >
                <span>{range.label}</span>
                <div
                  className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 ${
                    isSelected
                      ? "border-primary bg-primary text-white"
                      : "border-border bg-surface"
                  }`}
                >
                  {isSelected && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Non-Quotation Disclaimer Card */}
        <div className="p-3.5 rounded-xl bg-surface-subtle border border-border text-xs text-muted-foreground flex items-start gap-2.5">
          <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-foreground">Scoping Guidance:</strong> Indicating your investment scope helps us evaluate feasibility and propose the best architecture. Formal binding quotations are issued following technical discovery review.
          </p>
        </div>
      </div>

      {/* 2. Timeline & Start Urgency */}
      <div className="space-y-3 pt-2">
        <label className="block text-xs font-bold text-foreground">
          Project Kickoff Timeline
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {TIMELINE_URGENCIES.map((urg) => {
            const isSelected = budget.urgency === urg.value;
            return (
              <button
                key={urg.value}
                type="button"
                onClick={() => onChangeBudget({ urgency: urg.value })}
                className={`p-3 rounded-xl border text-left text-xs transition-all flex flex-col justify-between ${
                  isSelected
                    ? "border-primary bg-primary/5 text-foreground ring-1 ring-primary font-semibold"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-foreground block">
                      {urg.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground block mt-0.5 font-normal">
                      {urg.description}
                    </span>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 mt-0.5 ${
                      isSelected
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-surface"
                    }`}
                  >
                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Target Launch Date */}
      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-foreground">
          Target Launch Date (Optional)
        </label>
        <div className="relative max-w-xs">
          <input
            type="date"
            value={budget.targetLaunchDate || ""}
            onChange={(e) => onChangeBudget({ targetLaunchDate: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-border bg-surface text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      {/* 3. Preferred Consultation Format */}
      <div className="space-y-3 pt-2">
        <label className="block text-xs font-bold text-foreground">
          Preferred Format for Technical Consultation
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CONSULTATION_MODES.map((mode) => {
            const isSelected = budget.consultationFormat === mode.value;
            return (
              <button
                key={mode.value}
                type="button"
                onClick={() => onChangeBudget({ consultationFormat: mode.value })}
                className={`p-3 rounded-xl border text-left text-xs transition-all flex flex-col justify-between ${
                  isSelected
                    ? "border-primary bg-primary/5 text-foreground ring-1 ring-primary font-semibold"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold text-foreground block">
                      {mode.label}
                    </span>
                    <span className="text-[11px] text-muted-foreground block mt-0.5 font-normal">
                      {mode.description}
                    </span>
                  </div>
                  <div
                    className={`w-4 h-4 rounded-full flex items-center justify-center border shrink-0 mt-0.5 ${
                      isSelected
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-surface"
                    }`}
                  >
                    {isSelected && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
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
          onClick={onNext}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white font-bold text-xs hover:bg-primary/95 transition-all shadow-sm active:scale-[0.98]"
        >
          <span>Continue</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
