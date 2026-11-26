"use client";

import React, { useState, useRef } from "react";
import {
  ExternalResourceLink,
  UploadedAttachment,
  WizardFormState,
} from "@/config/wizard/types";
import { MarkdownRenderer } from "../MarkdownRenderer";
import {
  UploadCloud,
  FileText,
  Trash2,
  Plus,
  ExternalLink,
  Edit3,
  Eye,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Loader2,
  Heading1,
  Heading2,
  Bold,
  List,
  Code,
  Quote,
} from "lucide-react";

interface StepMaterialsAndBriefProps {
  formState: WizardFormState;
  onChangeMaterials: (materials: Partial<WizardFormState["materials"]>) => void;
  onBack: () => void;
  onNext: () => void;
}

export function StepMaterialsAndBrief({
  formState,
  onChangeMaterials,
  onBack,
  onNext,
}: StepMaterialsAndBriefProps) {
  const materials = formState.materials;
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState<"write" | "preview">("write");

  // External link form state
  const [newLinkPlatform, setNewLinkPlatform] = useState("Figma / Design File");
  const [newLinkUrl, setNewLinkUrl] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    setUploadError(null);
    setIsUploading(true);

    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("files", files[i]);
    }

    try {
      const res = await fetch("/api/contact/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "File upload failed");
      }

      const newUploadedFiles: UploadedAttachment[] = [
        ...(materials.files || []),
        ...data.files,
      ];
      onChangeMaterials({ files: newUploadedFiles });
    } catch (err: any) {
      setUploadError(err.message || "Could not upload files. Please try again.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveFile = (id: string) => {
    const updated = (materials.files || []).filter((f) => f.id !== id);
    onChangeMaterials({ files: updated });
  };

  const handleAddExternalLink = () => {
    if (!newLinkUrl.trim()) return;
    try {
      new URL(newLinkUrl);
    } catch {
      setUploadError("Please provide a valid URL including https://");
      return;
    }

    const newLink: ExternalResourceLink = {
      id: `link_${Date.now()}`,
      platform: newLinkPlatform,
      url: newLinkUrl.trim(),
    };

    onChangeMaterials({
      externalLinks: [...(materials.externalLinks || []), newLink],
    });
    setNewLinkUrl("");
    setUploadError(null);
  };

  const handleRemoveLink = (id: string) => {
    const updated = (materials.externalLinks || []).filter((l) => l.id !== id);
    onChangeMaterials({ externalLinks: updated });
  };

  // Markdown toolbar action
  const insertMarkdown = (before: string, after: string = "") => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const previousText = textarea.value;
    const selectedText = previousText.substring(start, end);

    const replacement = `${before}${selectedText || "text"}${after}`;
    const newText =
      previousText.substring(0, start) +
      replacement +
      previousText.substring(end);

    onChangeMaterials({ markdownBrief: newText });

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + before.length,
        start + before.length + (selectedText.length || 4)
      );
    }, 0);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-primary">
          Discovery Stage 2
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-foreground tracking-tight mt-1">
          Project Materials &amp; Brief
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 leading-relaxed">
          Share your existing documentation, brand assets, or draft an architectural brief. You can upload documents, paste Figma/Drive links, or type your brief directly in Markdown.
        </p>
      </div>

      {uploadError && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* 1. Drag & Drop File Upload Area */}
      <div className="space-y-3">
        <label className="block text-xs font-bold text-foreground">
          Upload Documents, Specifications or Brand Assets (Optional)
        </label>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileUpload(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="p-6 rounded-2xl border-2 border-dashed border-border hover:border-primary/50 bg-surface hover:bg-surface-subtle transition-all cursor-pointer text-center group"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files)}
          />

          <div className="w-12 h-12 rounded-2xl bg-surface-subtle group-hover:bg-primary/10 text-muted-foreground group-hover:text-primary mx-auto flex items-center justify-center transition-colors mb-3">
            {isUploading ? (
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            ) : (
              <UploadCloud className="w-6 h-6" />
            )}
          </div>

          <h3 className="text-xs sm:text-sm font-bold text-foreground">
            {isUploading
              ? "Uploading files securely..."
              : "Drop project files here, or click to browse"}
          </h3>
          <p className="text-[11px] text-muted-foreground mt-1">
            Supports PDF, Word, Excel, CSV, Presentations, Text, Markdown &amp; Images (Max 10MB per file, up to 5 files)
          </p>
        </div>

        {/* Uploaded Files List */}
        {materials.files && materials.files.length > 0 && (
          <div className="space-y-2 pt-1">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
              Attached Files ({materials.files.length}):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {materials.files.map((file) => (
                <div
                  key={file.id}
                  className="p-2.5 rounded-xl border border-border bg-surface flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5 truncate pr-2">
                    <FileText className="w-4 h-4 text-primary shrink-0" />
                    <div className="truncate">
                      <span className="font-semibold text-foreground truncate block">
                        {file.fileName}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {(file.fileSize / 1024).toFixed(1)} KB
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(file.id)}
                    className="p-1 text-muted-foreground hover:text-rose-600 transition-colors"
                    title="Remove file"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. External Links (Figma, Drive, GitHub) */}
      <div className="space-y-3 pt-2">
        <label className="block text-xs font-bold text-foreground">
          External Design or Documentation Links (Optional)
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={newLinkPlatform}
            onChange={(e) => setNewLinkPlatform(e.target.value)}
            className="px-3 py-2 rounded-xl border border-border bg-surface text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 shrink-0 sm:w-48"
          >
            <option value="Figma / Design">Figma / FigJam</option>
            <option value="Google Drive">Google Drive Folder</option>
            <option value="GitHub / GitLab">GitHub / GitLab Repo</option>
            <option value="Dropbox / OneDrive">Dropbox / OneDrive</option>
            <option value="Other Resource">Other Cloud Resource</option>
          </select>

          <input
            type="url"
            value={newLinkUrl}
            onChange={(e) => setNewLinkUrl(e.target.value)}
            placeholder="https://..."
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-surface text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 font-mono"
          />

          <button
            type="button"
            onClick={handleAddExternalLink}
            className="px-4 py-2 rounded-xl bg-surface border border-border text-foreground hover:bg-surface-subtle text-xs font-bold transition-all flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Link</span>
          </button>
        </div>

        {/* Existing External Links */}
        {materials.externalLinks && materials.externalLinks.length > 0 && (
          <div className="space-y-1.5">
            {materials.externalLinks.map((link) => (
              <div
                key={link.id}
                className="p-2 rounded-xl border border-border bg-surface flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 truncate pr-2">
                  <ExternalLink className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="font-semibold text-foreground shrink-0">
                    {link.platform}:
                  </span>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline font-mono text-[11px] truncate"
                  >
                    {link.url}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveLink(link.id)}
                  className="p-1 text-muted-foreground hover:text-rose-600 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Markdown Project Brief Editor with Toolbar */}
      <div className="space-y-2 pt-2">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-xs font-bold text-foreground">
              Custom Project Brief (Markdown Enabled)
            </label>
            <span className="text-[11px] text-muted-foreground block mt-0.5">
              Draft notes, technical specs, user stories, or deadlines directly in Markdown.
            </span>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center gap-1 bg-surface-subtle p-0.5 rounded-lg border border-border shrink-0">
            <button
              type="button"
              onClick={() => setEditorTab("write")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all flex items-center gap-1 ${
                editorTab === "write"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Edit3 className="w-3 h-3" /> Edit
            </button>
            <button
              type="button"
              onClick={() => setEditorTab("preview")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all flex items-center gap-1 ${
                editorTab === "preview"
                  ? "bg-surface text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Eye className="w-3 h-3" /> Preview
            </button>
          </div>
        </div>

        {editorTab === "write" ? (
          <div className="rounded-2xl border border-border bg-surface overflow-hidden focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition-all">
            {/* Toolbar */}
            <div className="p-2 border-b border-border bg-surface-subtle/50 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => insertMarkdown("# ")}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface border border-transparent hover:border-border transition-all"
                title="Heading 1"
              >
                <Heading1 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown("## ")}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface border border-transparent hover:border-border transition-all"
                title="Heading 2"
              >
                <Heading2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown("**", "**")}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface border border-transparent hover:border-border transition-all"
                title="Bold Text"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown("- ")}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface border border-transparent hover:border-border transition-all"
                title="Bullet List"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown("```\n", "\n```")}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface border border-transparent hover:border-border transition-all"
                title="Code Block"
              >
                <Code className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdown("> ")}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface border border-transparent hover:border-border transition-all"
                title="Blockquote"
              >
                <Quote className="w-3.5 h-3.5" />
              </button>
            </div>

            <textarea
              ref={textareaRef}
              rows={6}
              value={materials.markdownBrief}
              onChange={(e) =>
                onChangeMaterials({ markdownBrief: e.target.value })
              }
              placeholder="## Project Goals&#10;- Deliverable 1&#10;- Deliverable 2&#10;&#10;## Technical Constraints&#10;Must integrate with existing CRM..."
              className="w-full p-3.5 bg-transparent text-foreground text-xs placeholder:text-muted-foreground focus:outline-none leading-relaxed font-mono resize-y"
            />
          </div>
        ) : (
          <div className="p-4 min-h-[160px] rounded-2xl border border-border bg-surface text-xs leading-relaxed">
            <MarkdownRenderer content={materials.markdownBrief} />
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
