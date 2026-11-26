"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  CurrencyCode,
  EnquiryIntent,
  ServiceId,
  WizardFormState,
  WizardStepDefinition,
} from "@/config/wizard/types";
import {
  PRIMARY_SERVICES,
  getDefaultFormState,
  getServiceById,
} from "@/config/wizard/services";
import { trackEvent } from "@/lib/analytics/tracker";
import { getStoredAttribution } from "@/lib/analytics/utm";
import { WizardProgressBar } from "./WizardProgressBar";
import { StepIntro } from "./steps/StepIntro";
import { StepServices } from "./steps/StepServices";
import { StepBusinessDiscovery } from "./steps/StepBusinessDiscovery";
import { StepServiceBranch } from "./steps/StepServiceBranch";
import { StepMaterialsAndBrief } from "./steps/StepMaterialsAndBrief";
import { StepBudgetTimeline } from "./steps/StepBudgetTimeline";
import { StepContactConsent } from "./steps/StepContactConsent";
import { StepReviewSubmit } from "./steps/StepReviewSubmit";
import { StepConfirmation } from "./steps/StepConfirmation";
import { ContactForm } from "../ContactForm";
import { MessageSquare, Sparkles, RefreshCw } from "lucide-react";

const DRAFT_STORAGE_KEY = "megascript_wizard_draft_v2";

export function SmartEnquiryWizard() {
  const [formState, setFormState] = useState<WizardFormState>(getDefaultFormState);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRefCode, setSubmittedRefCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSimpleMode, setIsSimpleMode] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);

  // 1. Restore draft or initialize idempotency key
  useEffect(() => {
    setIsHydrated(true);

    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setFormState((prev) => ({
          ...prev,
          ...parsed,
          sessionStartedAt: Date.now(),
        }));
      } else {
        const key = `wiz_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        setFormState((prev) => ({ ...prev, idempotencyKey: key, sessionStartedAt: Date.now() }));
      }
    } catch {
      // Storage fallback
    }

    trackEvent("enquiry_wizard_started", {
      component: "SmartEnquiryWizard",
      route: "/contact",
    });
  }, []);

  // 2. Persist draft to sessionStorage on state changes
  useEffect(() => {
    if (!isHydrated || submittedRefCode) return;
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(formState));
    } catch {}
  }, [formState, isHydrated, submittedRefCode]);

  // 3. Compute dynamic steps based on current intent and selected services
  const steps: WizardStepDefinition[] = useMemo(() => {
    const list: WizardStepDefinition[] = [
      {
        id: "intro",
        key: "intro",
        title: "Intent",
        subtitle: "Project Objective",
        category: "intent",
      },
      {
        id: "services",
        key: "services",
        title: "Scope",
        subtitle: "Select Disciplines",
        category: "services",
      },
      {
        id: "business",
        key: "business",
        title: "Business",
        subtitle: "Brand Profile",
        category: "business",
      },
    ];

    // Dynamic branches for services intent
    if (formState.intent === "services") {
      formState.selectedServices.forEach((serviceId) => {
        const def = getServiceById(serviceId);
        if (def) {
          list.push({
            id: `branch_${serviceId}`,
            key: `branch_${serviceId}`,
            title: def.shortName,
            subtitle: `${def.shortName} Specs`,
            category: "discovery",
            serviceId,
          });
        }
      });
    }

    list.push(
      {
        id: "materials",
        key: "materials",
        title: "Materials",
        subtitle: "Files & Brief",
        category: "materials",
      },
      {
        id: "budget",
        key: "budget",
        title: "Investment",
        subtitle: "Budget & Schedule",
        category: "budget",
      },
      {
        id: "contact",
        key: "contact",
        title: "Contact",
        subtitle: "Notification Details",
        category: "contact",
      },
      {
        id: "review",
        key: "review",
        title: "Review",
        subtitle: "Final Verification",
        category: "review",
      }
    );

    return list;
  }, [formState.intent, formState.selectedServices]);

  // Ensure currentStepIndex remains in bounds if services are removed
  useEffect(() => {
    if (currentStepIndex >= steps.length) {
      setCurrentStepIndex(Math.max(0, steps.length - 1));
    }
  }, [steps.length, currentStepIndex]);

  // Smooth scroll back to top of wizard on stage change
  const scrollToTop = () => {
    if (containerRef.current) {
      const top = containerRef.current.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({ top, behavior: "smooth" });
    }
  };

  const handleNext = () => {
    const nextIdx = currentStepIndex + 1;
    if (nextIdx < steps.length) {
      setCurrentStepIndex(nextIdx);
      scrollToTop();
      trackEvent("enquiry_step_completed", {
        component: "SmartEnquiryWizard",
        metadata: {
          stepIndex: currentStepIndex,
          stepKey: steps[currentStepIndex]?.key,
          nextKey: steps[nextIdx]?.key,
        },
      });
    }
  };

  const handleBack = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(currentStepIndex - 1);
      scrollToTop();
    }
  };

  const handleJumpToCategory = (category: string) => {
    const targetIdx = steps.findIndex((s) => s.category === category);
    if (targetIdx !== -1) {
      setCurrentStepIndex(targetIdx);
      scrollToTop();
    }
  };

  // State mutators
  const handleChangeIntent = (intent: EnquiryIntent) => {
    setFormState((prev) => ({ ...prev, intent }));
    trackEvent("enquiry_type_selected", {
      metadata: { intent },
    });
  };

  const handleToggleService = (serviceId: ServiceId) => {
    setFormState((prev) => {
      const exists = prev.selectedServices.includes(serviceId);
      const nextServices = exists
        ? prev.selectedServices.filter((id) => id !== serviceId)
        : [...prev.selectedServices, serviceId];

      return { ...prev, selectedServices: nextServices };
    });

    trackEvent("enquiry_service_selected", {
      metadata: { serviceId },
    });
  };

  const handleSelectProduct = (productId: string) => {
    setFormState((prev) => ({ ...prev, selectedProduct: productId }));
  };

  const handleChangeBusiness = (businessData: Partial<WizardFormState["business"]>) => {
    setFormState((prev) => ({
      ...prev,
      business: { ...prev.business, ...businessData },
    }));
  };

  const handleChangeServiceAnswer = (
    serviceId: string,
    questionId: string,
    value: any
  ) => {
    setFormState((prev) => {
      const serviceAnswers = { ...prev.serviceAnswers };
      const currentServiceAnswers = { ...(serviceAnswers[serviceId] || {}) };
      currentServiceAnswers[questionId] = value;
      serviceAnswers[serviceId] = currentServiceAnswers;
      return { ...prev, serviceAnswers };
    });
  };

  const handleChangeMaterials = (materialsData: Partial<WizardFormState["materials"]>) => {
    setFormState((prev) => ({
      ...prev,
      materials: { ...prev.materials, ...materialsData },
    }));
  };

  const handleChangeBudget = (budgetData: Partial<WizardFormState["budget"]>) => {
    setFormState((prev) => ({
      ...prev,
      budget: { ...prev.budget, ...budgetData },
    }));
  };

  const handleChangeContact = (contactData: Partial<WizardFormState["contact"]>) => {
    setFormState((prev) => ({
      ...prev,
      contact: { ...prev.contact, ...contactData },
    }));
  };

  // Submission handler
  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // 1. Gather attribution data
      const { firstTouch, lastTouch } = getStoredAttribution();
      const currentUrlParams = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : ""
      );

      const payload = {
        intent: formState.intent,
        selectedServices: formState.selectedServices,
        primaryService: formState.selectedServices[0] || undefined,
        selectedProduct: formState.selectedProduct || undefined,
        business: formState.business,
        serviceAnswers: formState.serviceAnswers,
        materials: formState.materials,
        budget: formState.budget,
        contact: formState.contact,

        // Anti-spam & Idempotency
        honeypot: formState.honeypot,
        timestamp: formState.sessionStartedAt,
        idempotencyKey: formState.idempotencyKey,

        // Attribution
        utmSource: currentUrlParams.get("utm_source") || undefined,
        utmMedium: currentUrlParams.get("utm_medium") || undefined,
        utmCampaign: currentUrlParams.get("utm_campaign") || undefined,
        utmTerm: currentUrlParams.get("utm_term") || undefined,
        utmContent: currentUrlParams.get("utm_content") || undefined,
        referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
        landingPage: typeof window !== "undefined" ? window.location.pathname : "/contact",

        firstTouchSource: firstTouch?.source,
        firstTouchMedium: firstTouch?.medium,
        firstTouchCampaign: firstTouch?.campaign,
        firstTouchTerm: firstTouch?.term,
        firstTouchContent: firstTouch?.content,
        firstTouchReferrer: firstTouch?.referrer,
        firstTouchLanding: firstTouch?.landingPath,
        firstTouchTimestamp: firstTouch?.timestamp,

        lastTouchSource: lastTouch?.source,
        lastTouchMedium: lastTouch?.medium,
        lastTouchCampaign: lastTouch?.campaign,
        lastTouchTerm: lastTouch?.term,
        lastTouchContent: lastTouch?.content,
        lastTouchReferrer: lastTouch?.referrer,
        lastTouchLanding: lastTouch?.landingPath,
        lastTouchTimestamp: lastTouch?.timestamp,
      };

      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to submit project enquiry.");
      }

      setSubmittedRefCode(data.referenceCode);
      try {
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch {}

      trackEvent("enquiry_submission_completed", {
        component: "SmartEnquiryWizard",
        metadata: { referenceCode: data.referenceCode },
      });
    } catch (err: any) {
      setErrorMessage(err.message || "An error occurred while logging your enquiry.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormState(getDefaultFormState());
    setCurrentStepIndex(0);
    setSubmittedRefCode(null);
    setErrorMessage(null);
    try {
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
  };

  // If visitor toggled to simple mode, show the traditional contact form
  if (isSimpleMode) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-surface border border-border">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-foreground">Standard Message Mode</span>
            <span className="text-muted-foreground hidden sm:inline">&bull; 30-Second Quick Form</span>
          </div>
          <button
            type="button"
            onClick={() => setIsSimpleMode(false)}
            className="text-xs font-bold text-primary hover:underline flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Switch to Smart Project Wizard</span>
          </button>
        </div>

        <ContactForm />
      </div>
    );
  }

  // Active step definition
  const activeStep = steps[currentStepIndex] || steps[0];

  return (
    <div
      ref={containerRef}
      className="p-5 sm:p-8 lg:p-10 rounded-3xl border border-border bg-surface/70 backdrop-blur-sm shadow-sm space-y-6 transition-all"
    >
      {/* If enquiry was successfully logged, show confirmation screen */}
      {submittedRefCode ? (
        <StepConfirmation
          referenceCode={submittedRefCode}
          email={formState.contact.workEmail}
          name={formState.contact.fullName}
          onReset={handleReset}
        />
      ) : (
        <>
          {/* Progress Bar */}
          <WizardProgressBar
            currentStepIndex={currentStepIndex}
            totalSteps={steps.length}
            steps={steps}
            onStepClick={(idx) => {
              setCurrentStepIndex(idx);
              scrollToTop();
            }}
          />

          {/* Step Body */}
          <div className="pt-2">
            {activeStep.id === "intro" && (
              <StepIntro
                formState={formState}
                onChangeIntent={handleChangeIntent}
                onNext={handleNext}
              />
            )}

            {activeStep.id === "services" && (
              <StepServices
                formState={formState}
                onToggleService={handleToggleService}
                onSelectProduct={handleSelectProduct}
                onBack={handleBack}
                onNext={handleNext}
              />
            )}

            {activeStep.id === "business" && (
              <StepBusinessDiscovery
                formState={formState}
                onChangeBusiness={handleChangeBusiness}
                onBack={handleBack}
                onNext={handleNext}
              />
            )}

            {activeStep.category === "discovery" && activeStep.serviceId && (
              <StepServiceBranch
                key={activeStep.serviceId}
                service={getServiceById(activeStep.serviceId)!}
                answers={formState.serviceAnswers[activeStep.serviceId] || {}}
                onChangeAnswer={(qId, val) =>
                  handleChangeServiceAnswer(activeStep.serviceId!, qId, val)
                }
                branchIndex={
                  formState.selectedServices.indexOf(activeStep.serviceId)
                }
                totalBranches={formState.selectedServices.length}
                onBack={handleBack}
                onNext={handleNext}
              />
            )}

            {activeStep.id === "materials" && (
              <StepMaterialsAndBrief
                formState={formState}
                onChangeMaterials={handleChangeMaterials}
                onBack={handleBack}
                onNext={handleNext}
              />
            )}

            {activeStep.id === "budget" && (
              <StepBudgetTimeline
                formState={formState}
                onChangeBudget={handleChangeBudget}
                onBack={handleBack}
                onNext={handleNext}
              />
            )}

            {activeStep.id === "contact" && (
              <StepContactConsent
                formState={formState}
                onChangeContact={handleChangeContact}
                onBack={handleBack}
                onNext={handleNext}
              />
            )}

            {activeStep.id === "review" && (
              <StepReviewSubmit
                formState={formState}
                onJumpToStep={handleJumpToCategory}
                onBack={handleBack}
                onSubmit={handleSubmit}
                isSubmitting={isSubmitting}
                errorMessage={errorMessage}
              />
            )}
          </div>

          {/* Simple Mode Toggle Option */}
          <div className="pt-6 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
            <span className="hidden sm:inline">
              Need a quick, general inquiry without detailed scoping?
            </span>
            <button
              type="button"
              onClick={() => setIsSimpleMode(true)}
              className="font-semibold text-primary hover:underline flex items-center gap-1.5 ml-auto"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Switch to simple 30-sec contact form</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
