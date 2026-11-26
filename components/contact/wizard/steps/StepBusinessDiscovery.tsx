"use client";

import React, { useState } from "react";
import { WizardFormState } from "@/config/wizard/types";
import {
  INDUSTRIES,
  TARGET_AUDIENCES,
  ONLINE_PLATFORMS,
} from "@/config/wizard/services";
import { MarkdownRenderer } from "../MarkdownRenderer";
import {
  Building2,
  Globe,
  Users,
  MapPin,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Eye,
  Edit3,
} from "lucide-react";

interface StepBusinessDiscoveryProps {
  formState: WizardFormState;
  onChangeBusiness: (data: Partial<WizardFormState["business"]>) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepBusinessDiscovery({
  formState,
  onChangeBusiness,
  onBack,
  onNext,
}: StepBusinessDiscoveryProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewTab, setPreviewTab] = useState<"write" | "preview">("write");

  const business = formState.business;

  const handleTogglePlatform = (platformId: string) => {
    const current = new Set(business.onlinePresence);
    const newUrls = { ...business.onlineUrls };

    if (current.has(platformId)) {
      current.delete(platformId);
      delete newUrls[platformId];
    } else {
      current.add(platformId);
    }

    onChangeBusiness({
      onlinePresence: Array.from(current),
      onlineUrls: newUrls,
    });
  };

  const handleUrlChange = (platformId: string, url: string) => {
    onChangeBusiness({
      onlineUrls: {
        ...business.onlineUrls,
        [platformId]: url,
      },
    });
  };

  const handleContinue = () => {
    if (!business.brandName.trim()) {
      setErrorMsg("Please enter your business or brand name.");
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
          Discovery Stage 1
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
          Tell Us About Your Business
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
          Understanding your organization, operating model, and existing online footprint helps us recommend the optimal technical architecture and design direction.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Grid: Brand Name & Industry */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Business / Brand Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              value={business.brandName}
              onChange={(e) => {
                setErrorMsg(null);
                onChangeBusiness({ brandName: e.target.value });
              }}
              placeholder="e.g. Acme Logistics, Kwanza Health"
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Industry / Sector
          </label>
          <select
            value={business.industry}
            onChange={(e) => onChangeBusiness({ industry: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          >
            {INDUSTRIES.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Location & Target Audience */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Operating Location / Primary Market
          </label>
          <input
            type="text"
            value={business.location}
            onChange={(e) => onChangeBusiness({ location: e.target.value })}
            placeholder="e.g. Nairobi, Kenya; East Africa; Remote"
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-foreground">
            Target Audience
          </label>
          <select
            value={business.targetAudience}
            onChange={(e) => onChangeBusiness({ targetAudience: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-surface text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          >
            {TARGET_AUDIENCES.map((aud) => (
              <option key={aud.value} value={aud.value}>
                {aud.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Existing Online Presence */}
      <div className="space-y-3 pt-2">
        <label className="block text-xs font-bold text-foreground">
          Existing Online Presence
        </label>
        <p className="text-xs text-muted-foreground">
          Select any digital channels you currently maintain so we can evaluate your existing brand consistency.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {ONLINE_PLATFORMS.map((platform) => {
            const isChecked = business.onlinePresence.includes(platform.id);
            return (
              <button
                key={platform.id}
                type="button"
                onClick={() => handleTogglePlatform(platform.id)}
                className={`p-2.5 rounded-xl border text-left text-xs font-medium flex items-center justify-between transition-all ${
                  isChecked
                    ? "border-primary bg-primary/5 text-primary font-bold shadow-xs"
                    : "border-border bg-surface text-muted-foreground hover:bg-surface-subtle"
                }`}
              >
                <span>{platform.label}</span>
                <div
                  className={`w-4 h-4 rounded-md flex items-center justify-center border ${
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

        {/* Dynamic URL Inputs for Selected Platforms */}
        {business.onlinePresence.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Provide Links for Selected Channels:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {business.onlinePresence.map((platformId) => {
                const def = ONLINE_PLATFORMS.find((p) => p.id === platformId);
                return (
                  <div key={platformId} className="space-y-1">
                    <label className="text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                      <Globe className="w-3 h-3 text-primary" />
                      <span>{def?.label} URL</span>
                    </label>
                    <input
                      type="url"
                      value={business.onlineUrls[platformId] || ""}
                      onChange={(e) =>
                        handleUrlChange(platformId, e.target.value)
                      }
                      placeholder={def?.placeholder || "https://..."}
                      className="w-full px-3 py-2 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-mono"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Brief Description with Markdown Preview */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold text-foreground">
            Brief Overview of Your Business &amp; Value Proposition
          </label>
          <div className="flex items-center gap-1 bg-surface-subtle p-0.5 rounded-lg border border-border">
            <button
              type="button"
              onClick={() => setPreviewTab("write")}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-all flex items-center gap-1 ${
                previewTab === "write"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Edit3 className="w-3 h-3" /> Write
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab("preview")}
              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-all flex items-center gap-1 ${
                previewTab === "preview"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Eye className="w-3 h-3" /> Preview
            </button>
          </div>
        </div>

        {previewTab === "write" ? (
          <textarea
            rows={4}
            value={business.briefDescription}
            onChange={(e) =>
              onChangeBusiness({ briefDescription: e.target.value })
            }
            placeholder="Describe what your organization does, your core products or services, and who you serve..."
            className="w-full p-3.5 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all leading-relaxed"
          />
        ) : (
          <div className="p-3.5 min-h-[110px] rounded-xl border border-border bg-surface text-xs leading-relaxed">
            <MarkdownRenderer content={business.briefDescription} />
          </div>
        )}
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
