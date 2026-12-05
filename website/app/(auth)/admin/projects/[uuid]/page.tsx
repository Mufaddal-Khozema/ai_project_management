"use client";

import * as React from "react";
import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { client } from "@/lib/api";
import { integrationProviderById } from "@/lib/integrations";
import {
  ChevronLeft,
  MessageSquare,
  Volume2,
  FolderGit2,
  Bot,
  Sparkles,
  Lock,
  Trash2,
  AlertCircle,
  Loader2,
  Check,
  ChevronDown,
  Search,
  X,
  Activity,
  Layers,
  Clock,
} from "lucide-react";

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
      (o) => o.name.toLowerCase().includes(t) || (o.badge?.toLowerCase().includes(t) ?? false)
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
          isOpen ? "border-indigo-500 ring-2 ring-indigo-500/20 shadow-soft" : "border-hairline shadow-press hover:border-zinc-700/60"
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

export default function ProjectDetailPage() {
  const params = useParams();
  const uuid = params?.uuid as string;
  const router = useRouter();
  const queryClient = useQueryClient();

  const voiceFeatureEnabled =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_VOICE_FEATURE_ENABLED !== "false"
      : true;

  // Query project mapping
  const {
    data: mapping,
    isLoading: isLoadingMapping,
    error: mappingError,
  } = useQuery<ProjectMapping>({
    queryKey: ["projectMapping", uuid],
    queryFn: async () => {
      const res = await client.get<ProjectMapping>({
        security: [{ scheme: "bearer", type: "http" }],
        url: `/api/projects/${uuid}`,
      });
      if (res.error) throw new Error((res.error as any)?.detail || "Failed to load project");
      return res.data!;
    },
    enabled: Boolean(uuid),
  });

  // Settings form state
  const [projectName, setProjectName] = useState("");
  const [activeSync, setActiveSync] = useState(true);
  const [selectedTextChannel, setSelectedTextChannel] = useState("");
  const [selectedVoiceChannel, setSelectedVoiceChannel] = useState("");
  const [ambientEnabled, setAmbientEnabled] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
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

  const selectedComm = mapping?.comm_provider || "";

  // Query channels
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
    enabled: Boolean(selectedComm),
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
    enabled: selectedComm === "discord" && voiceFeatureEnabled,
  });

  const textChannelOptions: SelectOption[] = useMemo(
    () =>
      (textChannelsData?.scopes ?? []).map((c) => ({
        id: String(c.id),
        name: `#${c.name}`,
        icon: <MessageSquare size={13} className="text-zinc-400" />,
      })),
    [textChannelsData]
  );

  const voiceChannelOptions: SelectOption[] = useMemo(() => {
    const list: SelectOption[] = [
      { id: "", name: "No Voice Channel (Text Only)", icon: <X size={13} className="text-zinc-500" /> },
    ];
    (voiceChannelsData?.scopes ?? []).forEach((c) =>
      list.push({ id: String(c.id), name: c.name, icon: <Volume2 size={13} className="text-indigo-400" /> })
    );
    return list;
  }, [voiceChannelsData]);

  // Mutation: Save changes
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
          ambient_enabled: selectedComm === "discord" && Boolean(selectedVoiceChannel) ? ambientEnabled : false,
          active: activeSync,
        },
      });
      if (res.error) throw new Error((res.error as any)?.detail || "Failed to save project");
      return res.data;
    },
    onSuccess: () => {
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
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

  const resolvedChannelName = useMemo(() => {
    if (!mapping) return "";
    return textChannelsData?.scopes?.find((c) => String(c.id) === String(mapping.channel_id))?.name ?? mapping.channel_id;
  }, [mapping, textChannelsData]);

  const resolvedVoiceName = useMemo(() => {
    if (!mapping?.voice_channel_id) return "";
    return voiceChannelsData?.scopes?.find((c) => String(c.id) === String(mapping.voice_channel_id))?.name ?? mapping.voice_channel_id;
  }, [mapping, voiceChannelsData]);

  const pmInfo = mapping ? integrationProviderById[mapping.pm_provider] : null;
  const commInfo = mapping ? integrationProviderById[mapping.comm_provider] : null;

  if (isLoadingMapping) {
    return (
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/projects"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-muted hover:text-ink transition-colors"
          >
            <ChevronLeft size={18} />
          </Link>
          <div className="space-y-2 animate-pulse">
            <div className="h-6 w-48 rounded-lg bg-canvas shadow-press" />
            <div className="h-4 w-32 rounded bg-canvas shadow-press" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-canvas shadow-press" />
          ))}
        </div>
      </div>
    );
  }

  if (mappingError || !mapping) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 py-12 text-center">
        <AlertCircle size={40} className="mx-auto text-red-400" />
        <h2 className="text-lg font-bold text-ink">Project not found</h2>
        <p className="text-xs text-ink-muted">The project link you requested could not be located.</p>
        <Button size="sm" variant="outline" onClick={() => router.push("/admin/projects")}>
          Back to Projects
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Breadcrumb & Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/projects"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-hairline bg-canvas text-ink-muted hover:text-ink shadow-press transition-colors"
          >
            <ChevronLeft size={18} />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
                {mapping.project_name || mapping.project_id}
              </h1>
              {mapping.project_slug && (
                <Badge variant="outline" className="font-mono text-xs border-hairline text-ink-muted">
                  {mapping.project_slug}
                </Badge>
              )}
              <Badge
                variant="outline"
                className={`text-xs ${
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
            <div className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
              <span>Managed via</span>
              <div className="flex items-center gap-1 font-medium text-ink capitalize">
                {pmInfo?.logo && <img src={pmInfo.logo} alt={mapping.pm_provider} className="h-3.5 w-3.5 object-contain" />}
                <span>{pmInfo?.name || mapping.pm_provider}</span>
              </div>
              <span>&middot; Channel:</span>
              <div className="flex items-center gap-1 font-medium text-ink">
                {commInfo?.logo && <img src={commInfo.logo} alt={mapping.comm_provider} className="h-3.5 w-3.5 object-contain" />}
                <span>#{resolvedChannelName.replace(/^#/, "")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="bg-canvas border border-hairline shadow-press p-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="voice">Voice & AI Standups</TabsTrigger>
          <TabsTrigger value="settings">Project Settings</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-6">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="p-4 shadow-raise">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Health score</span>
                <Activity size={14} className="text-emerald-400" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-ink">100%</p>
              <p className="mt-1 text-[11px] text-emerald-400">On track &middot; Normal velocity</p>
            </Card>

            <Card className="p-4 shadow-raise">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Active Sprint</span>
                <Layers size={14} className="text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-ink">—</p>
              <p className="mt-1 text-[11px] text-ink-muted">Synced from {pmInfo?.name || "PM"}</p>
            </Card>

            <Card className="p-4 shadow-raise">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Task completions</span>
                <Clock size={14} className="text-indigo-400" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-ink">0 / 0</p>
              <p className="mt-1 text-[11px] text-ink-muted">No open blockers</p>
            </Card>

            <Card className="p-4 shadow-raise">
              <div className="flex items-center justify-between text-xs text-ink-muted">
                <span>Ambient Voice Bot</span>
                <Bot size={14} className={mapping.ambient_enabled ? "text-emerald-400" : "text-zinc-500"} />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-ink">
                {mapping.ambient_enabled && mapping.voice_channel_id ? "Active" : "Off"}
              </p>
              <p className="mt-1 text-[11px] text-ink-muted">
                {mapping.voice_channel_id ? `Linked to voice` : "No voice channel"}
              </p>
            </Card>
          </div>

          {/* Integration Status Card */}
          <Card className="overflow-hidden shadow-raise">
            <CardHeader className="border-b border-hairline/80 px-6 py-4">
              <CardTitle className="text-sm">Channel & Integration Status</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-ink uppercase tracking-wider">Project Management</p>
                  <div className="flex items-center gap-3 rounded-xl border border-hairline p-3 bg-canvas shadow-press">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas ring-1 ring-hairline">
                      {pmInfo?.logo ? <img src={pmInfo.logo} alt="" className="h-5 w-5 object-contain" /> : <FolderGit2 size={18} />}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink">{mapping.project_name || mapping.project_id}</p>
                      <p className="text-[11px] text-ink-muted capitalize">Provider: {mapping.pm_provider}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-semibold text-ink uppercase tracking-wider">Communication Channel</p>
                  <div className="flex items-center gap-3 rounded-xl border border-hairline p-3 bg-canvas shadow-press">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-canvas ring-1 ring-hairline">
                      {commInfo?.logo ? <img src={commInfo.logo} alt="" className="h-5 w-5 object-contain" /> : <MessageSquare size={18} />}
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink">#{resolvedChannelName.replace(/^#/, "")}</p>
                      <p className="text-[11px] text-ink-muted capitalize">
                        Provider: {mapping.comm_provider} {resolvedVoiceName && `· Voice: ${resolvedVoiceName}`}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Voice & AI Standups Tab */}
        <TabsContent value="voice" className="space-y-6">
          {selectedComm === "discord" ? (
            <Card className="shadow-raise">
              <CardHeader className="border-b border-hairline/80 px-6 py-4 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-sm">Discord WebRTC Audio & AI Standups</CardTitle>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Automated scrum facilitation, blocker detection, and meeting transcription.
                  </p>
                </div>
                {voiceFeatureEnabled && (
                  <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 text-indigo-400 text-xs">
                    <Sparkles size={11} className="mr-1" />
                    AI Standup Enabled
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-xs font-semibold text-ink">Voice Channel</label>
                    <p className="text-[11px] text-ink-muted mb-2">The bot connects here for scheduled Daily Scrums.</p>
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
                  </div>

                  <div className="flex flex-col justify-end">
                    <div className="flex items-start justify-between rounded-xl border border-hairline p-3.5 bg-canvas shadow-press">
                      <div className="pr-3">
                        <div className="flex items-center gap-1.5">
                          <Bot size={14} className="text-indigo-400" />
                          <span className="text-xs font-semibold text-ink">Always-On Ambient Assistant</span>
                          {ambientEnabled && selectedVoiceChannel && (
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] text-ink-muted">
                          Automatically generates tasks from conversation and posts scrum summaries to #{resolvedChannelName.replace(/^#/, "")}.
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
                            ? "bg-gradient-to-r from-indigo-500 to-purple-600 shadow-soft"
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
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    size="sm"
                    onClick={() => saveMutation.mutate()}
                    disabled={!hasChanges || saveMutation.isPending}
                    className="bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5 text-xs shadow-soft disabled:opacity-50"
                  >
                    {saveMutation.isPending ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : savedSuccess ? (
                      <Check size={13} />
                    ) : null}
                    <span>{savedSuccess ? "Saved!" : "Save Voice Settings"}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="p-8 text-center shadow-raise">
              <Lock size={32} className="mx-auto text-amber-400 mb-2" />
              <h3 className="text-sm font-bold text-ink">Voice Standups for Slack (Coming Soon)</h3>
              <p className="mt-1 text-xs text-ink-muted max-w-md mx-auto">
                Zoom and Slack Huddles audio integrations are scheduled for the next platform release. Text channel updates remain fully operational.
              </p>
            </Card>
          )}
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings" className="space-y-6">
          <Card className="shadow-raise">
            <CardHeader className="border-b border-hairline/80 px-6 py-4">
              <CardTitle className="text-sm">Channel Configuration</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              {errorMsg && (
                <div className="flex items-center justify-between rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-400">
                  <div className="flex items-center gap-2">
                    <AlertCircle size={14} />
                    <span>{errorMsg}</span>
                  </div>
                  <button type="button" onClick={() => setErrorMsg(null)}>
                    <X size={13} />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="page-project-name" className="text-xs font-semibold text-ink">Project Name</label>
                  <p className="text-[11px] text-ink-muted mb-2">Display name used across this workspace.</p>
                  <input
                    id="page-project-name"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder={mapping.project_id}
                    className="h-10 w-full rounded-xl border border-hairline bg-canvas px-3 text-xs font-medium text-ink shadow-press outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-ink">Connection Status</label>
                  <p className="text-[11px] text-ink-muted mb-2">Pause or resume sync without removing the channel mapping.</p>
                  <div className="inline-flex rounded-full bg-canvas p-0.5 shadow-press" role="group" aria-label="Connection status">
                    <button
                      type="button"
                      aria-pressed={activeSync}
                      onClick={() => setActiveSync(true)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        activeSync ? "bg-[var(--color-success)] text-white shadow-soft" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      aria-pressed={!activeSync}
                      onClick={() => setActiveSync(false)}
                      className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                        !activeSync ? "bg-canvas text-ink shadow-soft" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      Inactive
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-xs font-semibold text-ink">Primary Text Channel</label>
                  <p className="text-[11px] text-ink-muted mb-2">Receives automated summaries and alerts.</p>
                  <SearchableSelect
                    value={selectedTextChannel}
                    onChange={setSelectedTextChannel}
                    options={textChannelOptions}
                    placeholder="Choose text channel"
                    isLoading={isLoadingTextChannels}
                    disabled={isLoadingTextChannels}
                    icon={<MessageSquare size={13} />}
                  />
                </div>

                {selectedComm === "discord" && (
                  <div>
                    <label className="text-xs font-semibold text-ink">Voice Channel</label>
                    <p className="text-[11px] text-ink-muted mb-2">Used for ambient AI and audio scrums.</p>
                    <SearchableSelect
                      value={selectedVoiceChannel}
                      onChange={(v) => {
                        setSelectedVoiceChannel(v);
                        if (!v) setAmbientEnabled(false);
                      }}
                      options={voiceChannelOptions}
                      placeholder="Choose voice channel"
                      isLoading={isLoadingVoiceChannels}
                      disabled={isLoadingVoiceChannels}
                      icon={<Volume2 size={13} />}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-3">
                <Button
                  size="sm"
                  onClick={() => saveMutation.mutate()}
                  disabled={!hasChanges || saveMutation.isPending}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5 text-xs shadow-soft disabled:opacity-50"
                >
                  {saveMutation.isPending ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : savedSuccess ? (
                    <Check size={13} />
                  ) : null}
                  <span>{savedSuccess ? "Saved!" : "Save Changes"}</span>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Danger Zone */}
          <Card className="border-red-500/20 shadow-raise">
            <CardHeader className="border-b border-red-500/10 bg-red-500/[0.03] px-6 py-4">
              <CardTitle className="text-sm text-red-400">Danger Zone</CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-ink">Unlink this project from {commInfo?.name || "chat"}</p>
                  <p className="text-[11px] text-ink-muted mt-0.5">
                    This removes the channel link. Automated alerts and AI standups will cease.
                  </p>
                </div>
                {!showDeleteConfirm ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs gap-1.5"
                  >
                    <Trash2 size={13} />
                    <span>Unlink Project</span>
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => setShowDeleteConfirm(false)} className="text-xs">
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleDelete}
                      disabled={isDeleting}
                      className="bg-red-600 hover:bg-red-500 text-white text-xs gap-1"
                    >
                      {isDeleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                      <span>{isDeleting ? "Unlinking..." : "Confirm Unlink"}</span>
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
