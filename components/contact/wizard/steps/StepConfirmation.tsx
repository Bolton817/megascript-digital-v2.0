"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Copy,
  Check,
  MessageCircle,
  ArrowRight,
  Clock,
  ShieldCheck,
  FileText,
  Mail,
  Home,
} from "lucide-react";

interface StepConfirmationProps {
  referenceCode: string;
  email: string;
  name: string;
  onReset: () => void;
}

export function StepConfirmation({
  referenceCode,
  email,
  name,
  onReset,
}: StepConfirmationProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(referenceCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const whatsappMessage = encodeURIComponent(
    `Hello MegaScript Digital, I just submitted project enquiry reference ${referenceCode} on your website. Looking forward to our consultation.`
  );
  const whatsappUrl = `https://wa.me/254712345678?text=${whatsappMessage}`;

  return (
    <div className="space-y-6 text-center py-4 sm:py-6">
      {/* Success Icon */}
      <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
        <CheckCircle2 className="w-9 h-9 stroke-[2.5]" />
      </div>

      {/* Heading */}
      <div className="space-y-2 max-w-lg mx-auto">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
          Enquiry Received Successfully
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Thank you, <strong className="text-foreground">{name}</strong>. Your project discovery brief has been logged directly into our engineering operations queue.
        </p>
      </div>

      {/* Reference Code Card */}
      <div className="max-w-md mx-auto p-5 rounded-2xl border border-primary/20 bg-primary/5 text-center space-y-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-primary block">
          Your Project Reference Code
        </span>
        <div className="flex items-center justify-center gap-3">
          <span className="font-mono text-2xl sm:text-3xl font-extrabold text-foreground tracking-wider">
            {referenceCode}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="p-2 rounded-xl bg-surface border border-border text-muted-foreground hover:text-foreground hover:bg-surface-subtle transition-all active:scale-95"
            title="Copy reference code"
          >
            {copied ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground">
          A confirmation acknowledgement has been dispatched to{" "}
          <strong className="text-foreground">{email}</strong>.
        </p>
      </div>

      {/* What Happens Next - 3 Column Steps */}
      <div className="max-w-xl mx-auto pt-2 text-left">
        <h3 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3 text-center sm:text-left">
          What Happens Next:
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-primary font-bold text-xs">
              <FileText className="w-4 h-4" />
              <span>1. Technical Audit</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              A systems lead reviews your requirements, materials, and architectural scope.
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-primary font-bold text-xs">
              <Clock className="w-4 h-4" />
              <span>2. 24h SLA</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              We provide tailored feedback within 24 business hours (Monday–Friday, 8am–5pm EAT).
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-surface space-y-1.5">
            <div className="flex items-center gap-2 text-primary font-bold text-xs">
              <ShieldCheck className="w-4 h-4" />
              <span>3. Consultation</span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              We connect via your preferred channel for an in-depth scoping conversation.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="pt-4 max-w-md mx-auto flex flex-col sm:flex-row items-center justify-center gap-3">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-xs hover:bg-emerald-700 transition-all shadow-xs"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Fast-Track on WhatsApp</span>
        </a>

        <Link
          href="/"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-border bg-surface text-foreground font-semibold text-xs hover:bg-surface-subtle transition-all"
        >
          <Home className="w-4 h-4" />
          <span>Return to Homepage</span>
        </Link>
      </div>

      <div className="pt-2">
        <button
          type="button"
          onClick={onReset}
          className="text-xs text-muted-foreground hover:text-primary transition-colors underline"
        >
          Submit another project enquiry
        </button>
      </div>
    </div>
  );
}
