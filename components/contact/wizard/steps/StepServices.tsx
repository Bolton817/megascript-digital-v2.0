"use client";

import React, { useState } from "react";
import { ServiceId, WizardFormState } from "@/config/wizard/types";
import { PRIMARY_SERVICES, PRODUCTS } from "@/config/wizard/services";
import {
  Globe,
  Laptop,
  Smartphone,
  Palette,
  Video,
  MapPin,
  TrendingUp,
  Shield,
  Building2,
  ShoppingBag,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";

interface StepServicesProps {
  formState: WizardFormState;
  onToggleService: (serviceId: ServiceId) => void;
  onSelectProduct: (productId: string) => void;
  onBack: () => void;
  onNext: () => void;
}

// Icon mapping helper (no emojis)
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Globe,
  Laptop,
  Smartphone,
  Palette,
  Video,
  MapPin,
  TrendingUp,
  Shield,
  Building2,
  ShoppingBag,
  Calendar,
};

export function StepServices({
  formState,
  onToggleService,
  onSelectProduct,
  onBack,
  onNext,
}: StepServicesProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isServicesIntent = formState.intent === "services";

  const handleContinue = () => {
    if (isServicesIntent && formState.selectedServices.length === 0) {
      setErrorMsg("Please select at least one primary service to proceed.");
      return;
    }
    if (!isServicesIntent && formState.intent === "product" && !formState.selectedProduct) {
      setErrorMsg("Please select a product of interest.");
      return;
    }
    setErrorMsg(null);
    onNext();
  };

  return (
    <div className="space-y-6">
      {/* Step Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-primary">
          Scope Selection
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
          {isServicesIntent
            ? "Which Services Do You Require?"
            : formState.intent === "product"
            ? "Select the Software Solution"
            : "Strategic Collaboration Scope"}
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
          {isServicesIntent
            ? "You can select multiple services. We will dynamically adapt the discovery questions so you can specify exact requirements for each discipline."
            : formState.intent === "product"
            ? "Choose the product you are interested in exploring or licensing."
            : "Tell us about the nature of the partnership you wish to explore with MegaScript Digital."}
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Services Multi-Select Grid */}
      {isServicesIntent && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Click to select or deselect services:</span>
            <span className="font-semibold text-primary">
              {formState.selectedServices.length} Selected
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {PRIMARY_SERVICES.map((srv) => {
              const Icon = ICON_MAP[srv.iconName] || Globe;
              const isSelected = formState.selectedServices.includes(srv.id);

              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    onToggleService(srv.id);
                  }}
                  className={`p-4 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between ${
                    isSelected
                      ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                      : "border-border bg-surface hover:bg-surface-subtle hover:border-muted-foreground/30"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? "bg-primary text-white"
                          : "bg-surface-subtle text-foreground border border-border"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-foreground">
                          {srv.name}
                        </h3>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                        {srv.tagline}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs">
                    <span
                      className={`font-semibold ${
                        isSelected ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {isSelected ? "Included in Scope" : "Click to Add"}
                    </span>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                        isSelected
                          ? "border-primary bg-primary text-white"
                          : "border-border bg-surface"
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Products Selector */}
      {!isServicesIntent && formState.intent === "product" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {PRODUCTS.map((prod) => {
            const Icon = ICON_MAP[prod.iconName] || Shield;
            const isSelected = formState.selectedProduct === prod.id;

            return (
              <button
                key={prod.id}
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  onSelectProduct(prod.id);
                }}
                className={`p-4 rounded-2xl border text-left transition-all duration-200 flex flex-col justify-between ${
                  isSelected
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                    : "border-border bg-surface hover:bg-surface-subtle"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                        isSelected
                          ? "bg-primary text-white"
                          : "bg-surface-subtle text-foreground border border-border"
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-surface-subtle text-muted-foreground">
                      {prod.badge}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-foreground">
                    {prod.name}
                  </h3>
                  <span className="text-xs font-semibold text-primary block mt-0.5">
                    {prod.tagline}
                  </span>
                  <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                    {prod.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs">
                  <span
                    className={`font-semibold ${
                      isSelected ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {isSelected ? "Selected Solution" : "Select Product"}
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
      )}

      {/* Partnership / Other fallback guidance */}
      {(formState.intent === "partnership" || formState.intent === "other") && (
        <div className="p-5 rounded-2xl border border-border bg-surface space-y-3">
          <h3 className="text-sm font-bold text-foreground">
            {formState.intent === "partnership"
              ? "Strategic Alliance & Subcontracting"
              : "General Technology Consultation"}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            In the upcoming steps, we will capture your organization details, target collaboration model, and technical specifications so our executive team can review your proposal thoroughly.
          </p>
        </div>
      )}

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
