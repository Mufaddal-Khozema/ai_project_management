"use client";

import * as React from "react";
import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { client } from "@/lib/api";
import { integrationProviderById } from "@/lib/integrations";
import {
  Volume2,
  MessageSquare,
  AlertCircle,
  Loader2,
  Check,
  ChevronDown,
  Search,
  ArrowRight,
  Sparkles,
  X,
  Trash2,
  ExternalLink,
  Bot,
  Lock,
} from "lucide-react";
import Link from "next/link";

interface ProjectMapping {
  uuid: string;
  pm_provider: string;
  project_id: string;
  project_name?: string | null;
  project_slug?: string | null;
  comm_provider: string;
  guild_id?: string | null;
  channel_id: string;
  voice_channel_id?: string | null;
  ambient_enabled?: boolean;
  active: boolean;
  created_on: string;
  updated_on: string;
}

interface ProjectDetailSheetProps {
  uuid: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ChannelsApiResponse {
  scopes?: Array<{ id: string; name: string; parent_id?: string | null }>;
}

interface SelectOption {
  id: string;
  name: string;
  badge?: string;
  icon?: React.ReactNode;
}

function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  disabled,
  isLoading,
  icon,
  emptyText = "No items found",
}: {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder: string;
  disabled?: boolean;
  isLoading?: boolean;
  icon?: React.ReactNode;
  emptyText?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    setTimeout(() => searchInputRef.current?.focus(), 50);
    return () => document.removeEventListener("mousedown", handler);
  }, [isOpen]);

  const selectedItem = useMemo(() => options.find((o) => o.id === value), [options, value]);
  const filtered = useMemo(() => {
    if (!search.trim()) return options;
    const t = search.toLowerCase();
    return options.filter(
      (o) => o.name.toLowerCase().includes(t) || (o.badge?.toLowerCase().includes(t) ?? false),
    );
  }, [options, search]);

  return (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        disabled={disabled || isLoading}
        onClick={() => {
          if (!disabled && !isLoading) {
            setIsOpen((p) => !p);
            setSearch("");
          }
        }}
        className={`flex h-10 w-full items-center justify-between rounded-xl border px-3 py-2 text-xs outline-none transition-all bg-canvas ${
          isOpen
            ? "border-indigo-500 ring-2 ring-indigo-500/20 shadow-soft"
            : "border-hairline shadow-press hover:border-zinc-700/60"
        } ${disabled || isLoading ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
      >
        <div className="flex items-center gap-2 overflow-hidden">
          {icon && <span className="shrink-0 text-ink-muted">{icon}</span>}
          {isLoading ? (
            <span className="flex items-center gap-2 text-ink-muted">
              <Loader2 size={13} className="animate-spin text-indigo-500" />
              Loading...
            </span>
          ) : selectedItem ? (
            <div className="flex items-center gap-2 truncate">
              {selectedItem.icon && <span className="shrink-0">{selectedItem.icon}</span>}
              <span className="truncate font-medium text-ink">{selectedItem.name}</span>
              {selectedItem.badge && (
                <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-mono text-ink-muted ring-1 ring-hairline">
                  {selectedItem.badge}
                </span>
              )}
            </div>
          ) : (
            <span className="text-ink-muted">{placeholder}</span>
          )}
        </div>
        <ChevronDown
          size={14}
          className={`shrink-0 text-ink-muted transition-transform ${isOpen ? "rotate-180 text-indigo-500" : ""}`}
        />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-[calc(100%+6px)] z-50 w-full rounded-xl border border-hairline bg-canvas p-1.5 shadow-2xl shadow-black/40 animate-in fade-in-0 zoom-in-95 duration-150">
          {options.length > 5 && (
            <div className="relative mb-1.5 p-1">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="w-full rounded-lg border border-hairline bg-canvas/80 py-1.5 pl-8 pr-3 text-xs text-ink placeholder:text-ink-muted outline-none focus:border-indigo-500/80"
              />
            </div>
          )}
          <div className="max-h-52 overflow-y-auto space-y-0.5">
            {filtered.length === 0 ? (
              <div className="p-3 text-center text-xs text-ink-muted">{emptyText}</div>
            ) : (
              filtered.map((opt) => {
                const sel = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs transition-colors ${
                      sel ? "bg-indigo-600/15 text-indigo-400 font-medium" : "text-ink hover:bg-hairline/60"
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <span className="truncate">{opt.name}</span>
                      {opt.badge && (
                        <span className="shrink-0 rounded bg-canvas px-1.5 text-[10px] font-mono text-ink-muted ring-1 ring-hairline">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    {sel && <Check size={14} className="shrink-0 text-indigo-400" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ProjectDetailSheet({ uuid, open, onOpenChange }: ProjectDetailSheetProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const voiceFeatureEnabled =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_VOICE_FEATURE_ENABLED !== "false"
      : true;

  // Fetch the specific project mapping
  const { data: mapping, isLoading: isLoadingMapping } = useQuery<ProjectMapping>({
    queryKey: ["projectMapping", uuid],
    queryFn: async () => {
      const res = await client.get<ProjectMapping>({
        security: [{ scheme: "bearer", type: "http" }],
        url: `/api/projects/${uuid}`,
      });
      if (res.error) throw new Error((res.error as any)?.detail || "Failed to load project");
      return res.data!;
    },
    enabled: Boolean(uuid) && open,
  });

  // Editable state — synced from mapping once loaded
  const [projectName, setProjectName] = useState("");
  const [activeSync, setActiveSync] = useState(true);
  const [selectedTextChannel, setSelectedTextChannel] = useState("");
  const [selectedVoiceChannel, setSelectedVoiceChannel] = useState("");
  const [ambientEnabled, setAmbientEnabled] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (mapping) {
      setProjectName(mapping.project_name || "");
      setActiveSync(Boolean(mapping.active));
      setSelectedTextChannel(mapping.channel_id || "");
      setSelectedVoiceChannel(mapping.voice_channel_id || "");
      setAmbientEnabled(Boolean(mapping.ambient_enabled));
    }
  }, [mapping]);

  useEffect(() => {
    if (!open) {
      setShowDeleteConfirm(false);
      setErrorMsg(null);
    }
  }, [open]);

  const selectedComm = mapping?.comm_provider || "";

  const { data: textChannelsData, isLoading: isLoadingTextChannels } = useQuery<ChannelsApiResponse>({
    queryKey: ["channels", selectedComm, "text"],
    queryFn: async () => {
      const res = await client.get<ChannelsApiResponse>({
        security: [{ scheme: "bearer", type: "http" }],
        url: "/api/integrations/{provider}/channels",
        path: { provider: selectedComm },
        query: { type: "text" },
      });
      if (res.error) throw new Error((res.error as any)?.detail || "Failed to fetch text channels");
      return res.data ?? { scopes: [] };
    },
    enabled: Boolean(selectedComm) && open,
  });

  const { data: voiceChannelsData, isLoading: isLoadingVoiceChannels } = useQuery<ChannelsApiResponse>({
    queryKey: ["channels", selectedComm, "voice"],
    queryFn: async () => {
      const res = await client.get<ChannelsApiResponse>({
        security: [{ scheme: "bearer", type: "http" }],
        url: "/api/integrations/{provider}/channels",
        path: { provider: selectedComm },
        query: { type: "voice" },
      });
      if (res.error) throw new Error((res.error as any)?.detail || "Failed to fetch voice channels");
      return res.data ?? { scopes: [] };
    },
    enabled: selectedComm === "discord" && voiceFeatureEnabled && open,
  });

  const textChannelOptions: SelectOption[] = useMemo(
    () =>
      (textChannelsData?.scopes ?? []).map((c) => ({
        id: String(c.id),
        name: c.name.startsWith("#") ? c.name : `#${c.name}`,
        icon: <MessageSquare size={13} className="text-zinc-400" />,
      })),
    [textChannelsData],
  );

  const voiceChannelOptions: SelectOption[] = useMemo(() => {
    const list: SelectOption[] = [
      { id: "", name: "No Voice Channel", icon: <X size={13} className="text-zinc-500" /> },
    ];
    (voiceChannelsData?.scopes ?? []).forEach((c) =>
      list.push({ id: String(c.id), name: c.name, icon: <Volume2 size={13} className="text-indigo-400" /> }),
    );
    return list;
  }, [voiceChannelsData]);

  // Save updated channels/name/status
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!mapping) return;
      setErrorMsg(null);
      const res = await client.put({
        security: [{ scheme: "bearer", type: "http" }],
        url: "/api/projects",
        body: {
          project_name: projectName.trim() || undefined,
          pm_provider: mapping.pm_provider as "jira" | "taiga",
          project_id: mapping.project_id,
          comm_provider: mapping.comm_provider as "discord" | "slack",
          channel_id: selectedTextChannel,
          voice_channel_id: selectedComm === "discord" ? selectedVoiceChannel || null : null,
          ambient_enabled:
            selectedComm === "discord" && Boolean(selectedVoiceChannel) ? ambientEnabled : false,
          active: activeSync,
        },
      });
      if (res.error) throw new Error((res.error as any)?.detail || "Failed to save changes");
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projectMappings"] });
      queryClient.invalidateQueries({ queryKey: ["projectMapping", uuid] });
    },
    onError: (err: any) => setErrorMsg(err.message || "Failed to save"),
  });

  // Delete / Unlink
  const handleDelete = async () => {
    if (!mapping) return;
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      const res = await client.delete({
        security: [{ scheme: "bearer", type: "http" }],
        url: `/api/projects/${mapping.uuid}`,
      });
      if (res.error) throw new Error((res.error as any)?.detail || "Failed to unlink");
      queryClient.invalidateQueries({ queryKey: ["projectMappings"] });
      onOpenChange(false);
      router.push("/admin/projects");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to unlink project");
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const hasChanges =
    projectName !== (mapping?.project_name || "") ||
    activeSync !== Boolean(mapping?.active) ||
    selectedTextChannel !== (mapping?.channel_id || "") ||
    selectedVoiceChannel !== (mapping?.voice_channel_id || "") ||
    ambientEnabled !== Boolean(mapping?.ambient_enabled);

  const pmInfo = mapping ? integrationProviderById[mapping.pm_provider] : null;
  const commInfo = mapping ? integrationProviderById[mapping.comm_provider] : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full rounded-[28px] bg-canvas p-0 text-ink sm:max-w-xl sm:rounded-l-[32px] sm:rounded-r-none overflow-hidden"
      >
        {/* Header */}
        <SheetHeader className="border-b border-hairline/80 bg-canvas/60 px-6 py-5 sm:px-8">
          {isLoadingMapping ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-5 w-48 rounded-lg bg-canvas shadow-press" />
              <div className="h-3 w-64 rounded bg-canvas shadow-press" />
            </div>
          ) : mapping ? (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <SheetTitle className="text-lg font-bold truncate font-display text-ink">
                    {mapping.project_name || mapping.project_id}
                  </SheetTitle>
                  {mapping.project_slug && (
                    <Badge variant="outline" className="font-mono text-[10px] border-hairline text-ink-muted shrink-0">
                      {mapping.project_slug}
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className={`text-[10px] shrink-0 ${
                      mapping.active
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                        : "border-zinc-500/30 text-zinc-500"
                    }`}
                  >
                    {mapping.active ? (
                      <>
                        <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        Active
                      </>
                    ) : (
                      "Inactive"
                    )}
                  </Badge>
                </div>
                <SheetDescription className="mt-1 flex items-center gap-1.5 text-xs text-ink-muted">
                  {pmInfo?.logo && <img src={pmInfo.logo} alt={mapping.pm_provider} className="h-3 w-3 object-contain" />}
                  <span className="capitalize">{pmInfo?.name || mapping.pm_provider}</span>
                  <ArrowRight size={11} className="text-indigo-400" />
                  {commInfo?.logo && <img src={commInfo.logo} alt={mapping.comm_provider} className="h-3 w-3 object-contain" />}
                  <span className="capitalize">{commInfo?.name || mapping.comm_provider}</span>
                </SheetDescription>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href={`/admin/projects/${mapping.uuid}`}
                  className="flex items-center gap-1 rounded-full border border-hairline px-3 py-1.5 text-[11px] font-medium text-ink-muted hover:border-indigo-500/60 hover:text-indigo-400 transition-colors"
                >
                  Full view <ExternalLink size={11} />
                </Link>
                <SheetClose
                  aria-label="Close"
                  className="grid size-9 place-items-center rounded-full text-ink-muted transition hover:bg-hairline hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-4" />
                </SheetClose>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <SheetTitle>Project not found</SheetTitle>
              <SheetClose
                aria-label="Close"
                className="grid size-9 place-items-center rounded-full text-ink-muted transition hover:bg-hairline hover:text-ink"
              >
                <X className="size-4" />
              </SheetClose>
            </div>
          )}
        </SheetHeader>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 sm:px-8 space-y-5">
          {errorMsg && (
            <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
              <div className="flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button type="button" onClick={() => setErrorMsg(null)} className="rounded p-0.5 hover:bg-red-500/20">
                <X size={13} />
              </button>
            </div>
          )}

          {isLoadingMapping ? (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-10 rounded-xl bg-canvas shadow-press" />
              ))}
            </div>
          ) : mapping ? (
            <>
              {/* Stats row */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Health", value: "100%", sub: "On track" },
                  { label: "Sprint", value: "—", sub: "Not started" },
                  {
                    label: "Ambient AI",
                    value: mapping.ambient_enabled && mapping.voice_channel_id ? "ON" : "OFF",
                    sub: mapping.voice_channel_id ? "Voice linked" : "Text only",
                  },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-hairline bg-canvas/60 p-3 shadow-press">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">{stat.label}</p>
                    <p className="mt-1 text-lg font-bold text-ink">{stat.value}</p>
                    <p className="text-[10px] text-ink-muted">{stat.sub}</p>
                  </div>
                ))}
              </div>

              <div className="h-px bg-hairline/60" />

              {/* Project Name & Active Toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="detail-project-name" className="text-xs font-semibold text-ink">
                    Project Name
                  </label>
                  <input
                    id="detail-project-name"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder={mapping.project_id}
                    className="h-10 w-full rounded-xl border border-hairline bg-canvas px-3 text-xs font-medium text-ink shadow-press outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-ink">Status</span>
                  <div className="flex rounded-full bg-canvas p-0.5 shadow-press" role="group" aria-label="Project status">
                    <button
                      type="button"
                      aria-pressed={activeSync}
                      onClick={() => setActiveSync(true)}
                      className={`flex-1 rounded-full px-2.5 py-2 text-[11px] font-semibold transition ${
                        activeSync ? "bg-[var(--color-success)] text-white shadow-soft" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      aria-pressed={!activeSync}
                      onClick={() => setActiveSync(false)}
                      className={`flex-1 rounded-full px-2.5 py-2 text-[11px] font-semibold transition ${
                        !activeSync ? "bg-canvas text-ink shadow-soft" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      Inactive
                    </button>
                  </div>
                </div>
              </div>

              {/* Text channel */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <MessageSquare size={14} className="text-zinc-400" />
                  <label className="text-xs font-semibold text-ink">Primary Text Channel</label>
                </div>
                <SearchableSelect
                  value={selectedTextChannel}
                  onChange={setSelectedTextChannel}
                  options={textChannelOptions}
                  placeholder="Choose text channel"
                  isLoading={isLoadingTextChannels}
                  disabled={isLoadingTextChannels}
                  icon={<MessageSquare size={13} />}
                  emptyText="No text channels found"
                />
                <p className="text-[11px] text-ink-muted">AI scrum summaries and task alerts are delivered here.</p>
              </div>

              {/* Voice section */}
              {selectedComm === "discord" ? (
                <div className="rounded-xl border border-indigo-500/25 bg-gradient-to-br from-indigo-950/20 via-canvas to-canvas p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
                      <Volume2 size={13} />
                    </div>
                    <span className="text-xs font-semibold text-ink">Voice Channel &amp; AI Standups</span>
                    {voiceFeatureEnabled && (
                      <Badge variant="outline" className="ml-auto border-indigo-500/30 bg-indigo-500/10 text-indigo-400 text-[10px]">
                        <Sparkles size={10} className="mr-1" />
                        AI Ready
                      </Badge>
                    )}
                  </div>

                  {voiceFeatureEnabled ? (
                    <>
                      <SearchableSelect
                        value={selectedVoiceChannel}
                        onChange={(v) => {
                          setSelectedVoiceChannel(v);
                          if (!v) setAmbientEnabled(false);
                        }}
                        options={voiceChannelOptions}
                        placeholder="Select voice channel"
                        isLoading={isLoadingVoiceChannels}
                        disabled={isLoadingVoiceChannels}
                        icon={<Volume2 size={13} />}
                        emptyText="No voice channels found"
                      />

                      <div
                        className={`flex items-start justify-between rounded-xl border p-3 transition-colors ${
                          !selectedVoiceChannel
                            ? "border-hairline/60 bg-canvas/30 opacity-60"
                            : "border-indigo-500/20 bg-indigo-500/[0.04]"
                        }`}
                      >
                        <div className="space-y-0.5 pr-3">
                          <div className="flex items-center gap-1.5">
                            <Bot size={13} className="text-indigo-400" />
                            <span className="text-xs font-medium text-ink">Always-On Ambient Voice Assistant</span>
                            {ambientEnabled && selectedVoiceChannel && (
                              <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-ink-muted">
                            AI bot transcribes blockers and leads Daily Scrums.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={ambientEnabled}
                          disabled={!selectedVoiceChannel}
                          onClick={() => setAmbientEnabled((p) => !p)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                            ambientEnabled && selectedVoiceChannel
                              ? "bg-gradient-to-r from-indigo-500 to-purple-600"
                              : "bg-hairline"
                          } ${!selectedVoiceChannel ? "cursor-not-allowed opacity-40" : ""}`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ${
                              ambientEnabled && selectedVoiceChannel ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-ink-muted">Voice features are currently disabled in configuration.</p>
                  )}
                </div>
              ) : selectedComm === "slack" ? (
                <div className="rounded-xl border border-hairline/80 bg-canvas/40 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Lock size={13} className="text-amber-400" />
                      <span className="text-xs font-semibold text-ink">AI Voice Standups (Zoom)</span>
                    </div>
                    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-400 text-[10px]">
                      Coming Soon
                    </Badge>
                  </div>
                  <p className="text-[11px] text-ink-muted">
                    Voice scrum facilitation for Slack will be available with the Zoom integration.
                  </p>
                </div>
              ) : null}

              {/* Delete confirmation */}
              {showDeleteConfirm && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 space-y-2.5 animate-in fade-in-0 duration-200">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle size={15} className="text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-red-400">Unlink this project?</p>
                      <p className="text-[11px] text-red-300/80">
                        Channel alerts and AI scrum summaries will stop for this project.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowDeleteConfirm(false)}
                      disabled={isDeleting}
                      className="h-7 text-xs"
                    >
                      Keep Linked
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleDelete}
                      disabled={isDeleting}
                      className="h-7 text-xs bg-red-600 hover:bg-red-500 text-white gap-1"
                    >
                      {isDeleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                      {isDeleting ? "Unlinking..." : "Confirm Unlink"}
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-hairline p-6 text-center">
              <p className="text-xs text-ink-muted">Project not found or was deleted.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <SheetFooter className="mt-auto flex flex-row items-center justify-between border-t border-hairline/80 bg-canvas/60 px-6 py-4 sm:px-8">
          <div>
            {mapping && !showDeleteConfirm && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={saveMutation.isPending || isDeleting}
                className="text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 gap-1.5"
              >
                <Trash2 size={13} />
                <span>Unlink</span>
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={saveMutation.isPending || isDeleting}
              className="text-xs"
            >
              Close
            </Button>
            {hasChanges && (
              <Button
                size="sm"
                onClick={() => saveMutation.mutate()}
                disabled={!selectedTextChannel || saveMutation.isPending}
                className="bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5 text-xs font-medium px-4 disabled:opacity-50"
              >
                {saveMutation.isPending ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </Button>
            )}
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
