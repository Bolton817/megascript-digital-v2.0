"use client";

import React from "react";
import { WizardStepDefinition } from "@/config/wizard/types";
import { Check } from "lucide-react";

interface WizardProgressBarProps {
  currentStepIndex: number;
  totalSteps: number;
  steps: WizardStepDefinition[];
  onStepClick?: (index: number) => void;
}

export function WizardProgressBar({
  currentStepIndex,
  totalSteps,
  steps,
  onStepClick,
}: WizardProgressBarProps) {
  const progressPercent = Math.min(
    100,
    Math.round(((currentStepIndex + 1) / totalSteps) * 100)
  );
  const activeStep = steps[currentStepIndex] || steps[0];

  return (
    <div className="w-full space-y-3 pb-6 border-b border-border">
      {/* Top Meta: Step count & Percentage */}
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-primary px-2 py-0.5 rounded-full bg-primary/10">
            Stage {currentStepIndex + 1} of {totalSteps}
          </span>
          <span className="font-semibold text-foreground hidden sm:inline">
            &bull; {activeStep?.title}
          </span>
        </div>
        <span className="font-mono text-muted-foreground font-semibold">
          {progressPercent}% Complete
        </span>
      </div>

      {/* Progress Track */}
      <div className="w-full h-2 rounded-full bg-surface border border-border overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-primary to-orange-500 rounded-full transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Step Pills Navigation (desktop & tablet) */}
      <div className="hidden md:flex items-center gap-1.5 overflow-x-auto pt-1 no-scrollbar">
        {steps.map((step, idx) => {
          const isDone = idx < currentStepIndex;
          const isCurrent = idx === currentStepIndex;
          const isClickable = idx < currentStepIndex && onStepClick;

          return (
            <button
              key={step.id}
              type="button"
              disabled={!isClickable}
              onClick={() => isClickable && onStepClick?.(idx)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all shrink-0 ${
                isCurrent
                  ? "bg-primary text-white shadow-sm"
                  : isDone
                  ? "bg-surface text-foreground hover:bg-surface-subtle cursor-pointer border border-border"
                  : "bg-surface-subtle/50 text-muted-foreground/60 cursor-not-allowed border border-transparent"
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  isCurrent
                    ? "bg-white/20 text-white"
                    : isDone
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-muted-foreground/20 text-muted-foreground"
                }`}
              >
                {isDone ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : idx + 1}
              </span>
              <span className="truncate max-w-[110px]">{step.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
