"use client";

import React, { useState } from "react";
import { ServiceDefinition, WizardQuestion } from "@/config/wizard/types";
import {
  Globe,
  Laptop,
  Smartphone,
  Palette,
  Video,
  MapPin,
  TrendingUp,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";

interface StepServiceBranchProps {
  service: ServiceDefinition;
  answers: Record<string, any>;
  onChangeAnswer: (questionId: string, value: any) => void;
  branchIndex: number;
  totalBranches: number;
  onBack: () => void;
  onNext: () => void;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Globe,
  Laptop,
  Smartphone,
  Palette,
  Video,
  MapPin,
  TrendingUp,
};

export function StepServiceBranch({
  service,
  answers = {},
  onChangeAnswer,
  branchIndex,
  totalBranches,
  onBack,
  onNext,
}: StepServiceBranchProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const Icon = ICON_MAP[service.iconName] || Globe;

  const handleRadioSelect = (questionId: string, value: string) => {
    setErrorMsg(null);
    onChangeAnswer(questionId, value);
  };

  const handleCheckboxToggle = (questionId: string, value: string) => {
    setErrorMsg(null);
    const currentList: string[] = Array.isArray(answers[questionId])
      ? answers[questionId]
      : [];
    const set = new Set(currentList);
    if (set.has(value)) {
      set.delete(value);
    } else {
      set.add(value);
    }
    onChangeAnswer(questionId, Array.from(set));
  };

  const handleContinue = () => {
    // Check required questions
    for (const q of service.questions) {
      if (q.required) {
        const val = answers[q.id];
        if (
          val === undefined ||
          val === null ||
          val === "" ||
          (Array.isArray(val) && val.length === 0)
        ) {
          setErrorMsg(`Please answer: "${q.label}" before proceeding.`);
          return;
        }
      }
    }
    setErrorMsg(null);
    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Service Header */}
      <div className="p-4 rounded-2xl bg-surface border border-border flex items-start gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0 shadow-xs">
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary">
              Discovery Branch {branchIndex + 1} of {totalBranches}
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-foreground mt-0.5">
            {service.name}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {service.tagline}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Questions Stack */}
      <div className="space-y-6">
        {service.questions.map((q: WizardQuestion) => {
          return (
            <div key={q.id} className="space-y-2.5">
              <div>
                <label className="block text-xs font-bold text-foreground">
                  {q.label} {q.required && <span className="text-rose-500">*</span>}
                </label>
                {q.description && (
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {q.description}
                  </p>
                )}
              </div>

              {/* Radio Type */}
              {q.type === "radio" && q.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt) => {
                    const isSelected = answers[q.id] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleRadioSelect(q.id, opt.value)}
                        className={`p-3 rounded-xl border text-left transition-all text-xs flex flex-col justify-between ${
                          isSelected
                            ? "border-primary bg-primary/5 text-foreground ring-1 ring-primary font-semibold"
                            : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-bold text-foreground block">
                              {opt.label}
                            </span>
                            {opt.description && (
                              <span className="text-[11px] text-muted-foreground block mt-0.5 font-normal leading-relaxed">
                                {opt.description}
                              </span>
                            )}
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
              )}

              {/* Checkbox Type */}
              {q.type === "checkbox" && q.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => {
                    const currentValues: string[] = Array.isArray(answers[q.id])
                      ? answers[q.id]
                      : [];
                    const isChecked = currentValues.includes(opt.value);

                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleCheckboxToggle(q.id, opt.value)}
                        className={`p-2.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                          isChecked
                            ? "border-primary bg-primary/5 text-primary font-bold shadow-xs"
                            : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle"
                        }`}
                      >
                        <span className="truncate pr-2">{opt.label}</span>
                        <div
                          className={`w-4 h-4 rounded-md flex items-center justify-center border shrink-0 ${
                            isChecked
                              ? "border-primary bg-primary text-white"
                              : "border-border bg-surface"
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Textarea Type */}
              {q.type === "textarea" && (
                <textarea
                  rows={3}
                  value={answers[q.id] || ""}
                  onChange={(e) => {
                    setErrorMsg(null);
                    onChangeAnswer(q.id, e.target.value);
                  }}
                  placeholder={q.placeholder || "Provide specific details..."}
                  className="w-full p-3 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all leading-relaxed"
                />
              )}

              {/* Text Input */}
              {q.type === "text" && (
                <input
                  type="text"
                  value={answers[q.id] || ""}
                  onChange={(e) => {
                    setErrorMsg(null);
                    onChangeAnswer(q.id, e.target.value);
                  }}
                  placeholder={q.placeholder || "Enter details..."}
                  className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
              )}
            </div>
          );
        })}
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
          <span>Continue</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
