import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePermission, hasPermission } from "@/features/auth/rbac";
import { getLeadById } from "@/server/services/crm/leads";
import { db } from "@/server/db";
import { SessionInactivityGuard } from "@/components/admin/SessionInactivityGuard";
import { LeadStatusSelector } from "@/components/admin/leads/LeadStatusSelector";
import { LeadAssigneeSelector } from "@/components/admin/leads/LeadAssigneeSelector";
import { LeadNoteForm } from "@/components/admin/leads/LeadNoteForm";
import { Button } from "@/components/ui/Button";
import { MarkdownRenderer } from "@/components/contact/wizard/MarkdownRenderer";
import {
  ArrowLeft,
  Mail,
  Phone,
  Calendar,
  Globe,
  Tag,
  Clock,
  User,
  History,
  MessageSquare,
  ShieldCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Building2,
  Coins,
  Layers,
} from "lucide-react";

interface LeadDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function MasterLeadDetailPage({
  params,
}: LeadDetailPageProps) {
  const { user } = await requirePermission("leads.read", {
    isQualifyingActivity: true,
  });

  const resolvedParams = await params;
  const leadId = resolvedParams.id;

  const [lead, canManage, allUsers] = await Promise.all([
    getLeadById(leadId),
    hasPermission(user.id, "leads.manage"),
    db.user.findMany({
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
  ]);

  if (!lead) {
    notFound();
  }

  const createdDate = new Intl.DateTimeFormat("en-KE", {
    dateStyle: "full",
    timeStyle: "medium",
  }).format(new Date(lead.createdAt));

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-8 lg:p-12">
      <SessionInactivityGuard />

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Navigation & Header */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/master/leads"
              className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface border border-border transition-colors"
              title="Back to all leads"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  CRM Lead Detail
                </span>
                <span className="text-xs text-muted-foreground">&bull;</span>
                <span className="text-xs font-mono font-bold text-foreground">
                  {lead.referenceCode}
                </span>
              </div>
              <h1 className="text-2xl font-bold text-foreground">
                {lead.name} &ndash; {lead.topic}
              </h1>
            </div>
          </div>

          {/* Quick Action Controls (Status & Assignee) */}
          <div className="flex flex-wrap items-center gap-4 bg-surface p-3 rounded-2xl border border-border shadow-sm">
            <LeadStatusSelector
              leadId={lead.id}
              currentStatus={lead.status}
              disabled={!canManage}
            />
            <div className="h-6 w-px bg-border hidden sm:block" />
            <LeadAssigneeSelector
              leadId={lead.id}
              assignedUserId={lead.assignedUserId}
              users={allUsers}
              disabled={!canManage}
            />
          </div>
        </header>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (lg:col-span-7): Client Info, Message & Attribution */}
          <div className="lg:col-span-7 space-y-6">
            {/* Contact Details Card */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                Client Contact Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <User className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="text-muted-foreground block">Full Name</span>
                    <span className="font-semibold text-foreground text-sm">
                      {lead.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Mail className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="text-muted-foreground block">Work Email</span>
                    <a
                      href={`mailto:${lead.email}`}
                      className="font-medium text-primary hover:underline"
                    >
                      {lead.email}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Phone className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="text-muted-foreground block">Telephone</span>
                    {lead.phone ? (
                      <a
                        href={`tel:${lead.phone}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {lead.phone}
                      </a>
                    ) : (
                      <span className="text-muted-foreground italic">
                        Not provided
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                  <div>
                    <span className="text-muted-foreground block">Received At</span>
                    <span className="text-foreground">{createdDate}</span>
                  </div>
                </div>

                {lead.organization && (
                  <div className="flex items-start gap-2.5">
                    <Building2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <span className="text-muted-foreground block">Organization / Brand</span>
                      <span className="font-semibold text-foreground text-sm">
                        {lead.organization}
                      </span>
                    </div>
                  </div>
                )}

                {lead.preferredContactMode && (
                  <div className="flex items-start gap-2.5">
                    <MessageSquare className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <span className="text-muted-foreground block">Preferred Channel</span>
                      <span className="font-semibold text-foreground capitalize">
                        {lead.preferredContactMode}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Structured Project Brief & Discovery Section */}
            {lead.structuredEnquiry && (
              <div className="rounded-2xl border border-primary/20 bg-surface p-6 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-primary" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                      Structured Project Discovery Brief
                    </h2>
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                    Smart Wizard v{lead.wizardVersion || "2.0"}
                  </span>
                </div>

                {/* 1. Business Profile */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-primary" /> Business &amp; Market Context
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-3.5 rounded-xl bg-surface-subtle border border-border">
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Brand Name</span>
                      <span className="font-bold text-foreground">
                        {(lead.structuredEnquiry as any)?.business?.brandName || lead.organization || "N/A"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Industry</span>
                      <span className="font-semibold text-foreground">
                        {lead.industry || (lead.structuredEnquiry as any)?.business?.industry || "N/A"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Location</span>
                      <span className="font-semibold text-foreground">
                        {(lead.structuredEnquiry as any)?.business?.location || "N/A"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Target Audience</span>
                      <span className="font-semibold text-foreground uppercase">
                        {(lead.structuredEnquiry as any)?.business?.targetAudience || "N/A"}
                      </span>
                    </div>
                  </div>

                  {/* Online Channels Links */}
                  {(lead.structuredEnquiry as any)?.business?.onlineUrls &&
                    Object.keys((lead.structuredEnquiry as any).business.onlineUrls).length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {Object.entries((lead.structuredEnquiry as any).business.onlineUrls).map(
                          ([platform, url]) => (
                            <a
                              key={platform}
                              href={String(url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-border bg-surface text-xs font-medium text-foreground hover:bg-surface-subtle transition-colors"
                            >
                              <Globe className="w-3 h-3 text-primary" />
                              <span className="capitalize">{platform}</span>
                              <ExternalLink className="w-3 h-3 text-muted-foreground" />
                            </a>
                          )
                        )}
                      </div>
                    )}
                </div>

                {/* 2. Services & Specifications */}
                <div className="space-y-3 pt-2">
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-primary" /> Technical Service Specifications
                  </span>

                  {lead.primaryService && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary font-bold text-xs">
                        Primary: {lead.primaryService}
                      </span>
                      {lead.additionalServices &&
                        lead.additionalServices.map((srv, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-lg bg-surface-subtle border border-border text-foreground font-semibold text-xs"
                          >
                            + {srv}
                          </span>
                        ))}
                    </div>
                  )}

                  {/* Dynamic Question & Answer breakdown */}
                  {(lead.structuredEnquiry as any)?.serviceAnswers && (
                    <div className="space-y-2.5">
                      {Object.entries((lead.structuredEnquiry as any).serviceAnswers).map(
                        ([serviceId, answers]: [string, any]) => {
                          const keys = Object.keys(answers || {});
                          if (keys.length === 0) return null;

                          return (
                            <div
                              key={serviceId}
                              className="p-3.5 rounded-xl bg-surface-subtle border border-border text-xs space-y-2"
                            >
                              <span className="font-bold text-foreground uppercase text-[10px] tracking-wider block text-primary">
                                {serviceId.replace(/-/g, " ")} Discovery Responses:
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                {Object.entries(answers).map(([qKey, qVal]) => {
                                  const displayValue = Array.isArray(qVal)
                                    ? qVal.join(", ")
                                    : String(qVal);

                                  return (
                                    <div key={qKey} className="space-y-0.5">
                                      <span className="text-muted-foreground block text-[11px] capitalize">
                                        {qKey.replace(/_/g, " ")}:
                                      </span>
                                      <span className="font-semibold text-foreground block">
                                        {displayValue || "None specified"}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>
                  )}
                </div>

                {/* 3. Attached Files & External Resources */}
                <div className="space-y-2.5 pt-2">
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-primary" /> Attached Materials &amp; Resources
                  </span>

                  {lead.attachments && lead.attachments.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {lead.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="p-3 rounded-xl border border-border bg-surface-subtle flex items-center justify-between text-xs"
                        >
                          <div className="flex items-center gap-2.5 truncate pr-2">
                            <FileText className="w-4 h-4 text-primary shrink-0" />
                            <div className="truncate">
                              <span className="font-semibold text-foreground truncate block">
                                {att.fileName}
                              </span>
                              <span className="text-[10px] text-muted-foreground">
                                {(att.fileSize / 1024).toFixed(1)} KB &bull; {att.mimeType}
                              </span>
                            </div>
                          </div>

                          <a
                            href={`/api/master/leads/${lead.id}/attachments/${att.id}`}
                            download={att.fileName}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-border text-foreground hover:bg-primary hover:text-white transition-colors shrink-0 text-xs font-semibold"
                            title="Download attachment"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </a>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground italic">
                      No document files attached with this enquiry.
                    </p>
                  )}

                  {/* External Links */}
                  {(lead.structuredEnquiry as any)?.materials?.externalLinks &&
                    (lead.structuredEnquiry as any).materials.externalLinks.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] font-semibold text-muted-foreground uppercase block">
                          External Asset Links:
                        </span>
                        {(lead.structuredEnquiry as any).materials.externalLinks.map(
                          (link: any, idx: number) => (
                            <div
                              key={idx}
                              className="p-2 rounded-xl border border-border bg-surface flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2 truncate pr-2">
                                <ExternalLink className="w-3.5 h-3.5 text-primary shrink-0" />
                                <span className="font-semibold text-foreground">{link.platform}:</span>
                                <a
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-primary hover:underline font-mono text-[11px] truncate"
                                >
                                  {link.url}
                                </a>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                </div>

                {/* 4. Scope, Budget & Target Timeline */}
                <div className="space-y-2 pt-2">
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-primary" /> Budget, Schedule &amp; Consultation
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-3.5 rounded-xl bg-surface-subtle border border-border">
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Budget Scope</span>
                      <span className="font-bold text-foreground">
                        {lead.budgetCurrency || "KES"} {lead.budgetRange || "Standard"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Timeline Urgency</span>
                      <span className="font-semibold text-foreground">
                        {lead.timeline || "Within 1 Month"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Target Launch</span>
                      <span className="font-semibold text-foreground">
                        {lead.targetLaunchDate
                          ? new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(
                              new Date(lead.targetLaunchDate)
                            )
                          : "Flexible"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-[10px] uppercase font-semibold">Consultation Format</span>
                      <span className="font-semibold text-foreground capitalize">
                        {(lead.structuredEnquiry as any)?.budget?.consultationFormat || "Google Meet"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 5. Custom Client Brief (Markdown) */}
                {lead.clientBriefMarkdown && (
                  <div className="space-y-2 pt-2">
                    <span className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-primary" /> Client Project Brief (Markdown)
                    </span>
                    <div className="p-4 rounded-xl bg-surface-subtle border border-border text-xs leading-relaxed max-h-72 overflow-y-auto">
                      <MarkdownRenderer content={lead.clientBriefMarkdown} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Message & Scope Card */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                  Enquiry Message Text
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                  {lead.topic}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-surface-subtle border border-border text-xs sm:text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                {lead.message}
              </div>
            </div>

            {/* Campaign & UTM Attribution Card */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
                Campaign &amp; Acquisition Attribution
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                    UTM Source
                  </span>
                  <span className="font-semibold text-foreground">
                    {lead.utmAttribution?.utmSource || "Direct / Organic"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                    UTM Medium
                  </span>
                  <span className="font-semibold text-foreground">
                    {lead.utmAttribution?.utmMedium || "N/A"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                    UTM Campaign
                  </span>
                  <span className="font-semibold text-foreground">
                    {lead.utmAttribution?.utmCampaign || "N/A"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-surface-subtle border border-border">
                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                    Source Channel
                  </span>
                  <span className="font-semibold text-foreground">
                    {lead.sourceChannel}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-surface-subtle border border-border col-span-2">
                  <span className="text-muted-foreground block text-[10px] uppercase font-semibold">
                    Landing Page
                  </span>
                  <span className="font-mono text-[11px] text-foreground truncate block">
                    {lead.landingPage || "/contact"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (lg:col-span-5): Internal Notes & Audit Event Timeline */}
          <div className="lg:col-span-5 space-y-6">
            {/* Internal Notes Card */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-primary" />
                  <span>Internal Team Notes</span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  {lead.notes.length} notes
                </span>
              </div>

              {/* Add Note Form */}
              {canManage ? (
                <LeadNoteForm leadId={lead.id} />
              ) : (
                <div className="text-xs text-muted-foreground italic">
                  Read-only view. Manage permissions required to post notes.
                </div>
              )}

              {/* Notes List */}
              <div className="space-y-3 pt-2 border-t border-border">
                {lead.notes.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic text-center py-4">
                    No internal notes yet. Use the form above to log team remarks.
                  </p>
                ) : (
                  lead.notes.map((note) => {
                    const noteDate = new Intl.DateTimeFormat("en-KE", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }).format(new Date(note.createdAt));

                    return (
                      <div
                        key={note.id}
                        className="rounded-xl border border-border bg-surface-subtle p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-foreground">
                            {note.author.name || note.author.email}
                          </span>
                          <span className="text-muted-foreground">
                            {noteDate}
                          </span>
                        </div>
                        <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap">
                          {note.note}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Lifecycle Audit Event Timeline */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-foreground flex items-center gap-2">
                  <History className="h-4 w-4 text-primary" />
                  <span>Lifecycle Event Trail</span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  {lead.events.length} events
                </span>
              </div>

              <div className="space-y-3 pt-2 border-t border-border">
                {lead.events.map((evt, idx) => {
                  const evtDate = new Intl.DateTimeFormat("en-KE", {
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(evt.createdAt));

                  return (
                    <div key={evt.id} className="flex items-start gap-3 text-xs">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary mt-0.5">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground text-[11px]">
                            {evt.eventType}
                          </span>
                          <span className="text-muted-foreground text-[10px] shrink-0">
                            {evtDate}
                          </span>
                        </div>
                        <p className="text-muted-foreground text-[11px] mt-0.5 leading-snug">
                          {evt.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
