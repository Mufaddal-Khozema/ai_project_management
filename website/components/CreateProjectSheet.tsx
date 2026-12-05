"use client";

import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useListIntegrationsQuery,
  listProjectsOptions,
  listChannelsOptions,
  listProjectsQueryKey,
} from "@/lib/api/@tanstack/react-query.gen";
import { client } from "@/lib/api";
import { Check, Loader2, X, AlertCircle, Volume2, Bot, Sparkles, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { integrationProviderById } from "@/lib/integrations";

function ProviderIcon({ provider }: { provider: string }) {
  const meta = integrationProviderById[provider];
  return meta?.logo ? (
    <img
      src={meta.logo}
      alt=""
      aria-hidden="true"
      className="size-4 shrink-0 object-contain"
    />
  ) : (
    <span className="grid size-4 shrink-0 place-items-center text-[9px] font-bold uppercase text-ink-muted" aria-hidden="true">
      {provider.slice(0, 1)}
    </span>
  );
}

export interface UpsertProjectInput {
  project_name?: string;
  pm_provider: "jira" | "taiga";
  project_id: string;
  comm_provider: "slack" | "discord";
  channel_id: string;
  voice_channel_id?: string | null;
  ambient_enabled?: boolean;
  active: boolean;
}

export interface ProjectMappingItem {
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
}

interface CreateProjectSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (projectName: string, channelName: string) => void;
  prefill?: ProjectPrefill | null;
  editProject?: {
    id: string;
    name?: string;
    pm_provider?: "jira" | "taiga";
  } | null;
}

export interface ProjectPrefill {
  name?: string;
  pm_provider?: "jira" | "taiga";
  project_id?: string;
  comm_provider?: "slack" | "discord";
  channel_id?: string;
}

export function CreateProjectSheet({
  open,
  onOpenChange,
  onCreated,
  prefill,
  editProject,
}: CreateProjectSheetProps) {
  const queryClient = useQueryClient();

  // Selected state
  const [pmProvider, setPmProvider] = useState<"jira" | "taiga">("jira");
  const [commProvider, setCommProvider] = useState<"slack" | "discord">("slack");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedProjectName, setSelectedProjectName] = useState<string>("");
  const [projectName, setProjectName] = useState<string>("");
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null);
  const [selectedChannelName, setSelectedChannelName] = useState<string>("");
  const [selectedVoiceChannelId, setSelectedVoiceChannelId] = useState<string>("");
  const [ambientEnabled, setAmbientEnabled] = useState<boolean>(false);
  const [activeSync, setActiveSync] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const voiceFeatureEnabled =
    typeof process !== "undefined"
      ? process.env.NEXT_PUBLIC_VOICE_FEATURE_ENABLED !== "false"
      : true;

  // Integrations query
  const { data: integrationsData } = useListIntegrationsQuery();

  const connectedProviders = useMemo(() => {
    const connected = (integrationsData?.integrations ?? []).filter(
      (i) => i.status === "connected"
    );
    return new Set(connected.map((i) => i.provider));
  }, [integrationsData]);

  // Existing project mappings from Litestar backend
  const { data: mappingsData } = useQuery<ProjectMappingItem[]>({
    queryKey: ["projectMappings"],
    queryFn: async () => {
      const response = await client.get({
        url: "/api/projects",
      });
      return (response.data as ProjectMappingItem[]) ?? [];
    },
    enabled: open,
  });

  const existingProjectKeys = useMemo(() => {
    const list = Array.isArray(mappingsData) ? mappingsData : [];
    return new Set(
      list
        .filter((m) => m.project_id !== editProject?.id)
        .map((m) => `${m.pm_provider}:${m.project_id}`)
    );
  }, [mappingsData, editProject]);

  // Load both provider catalogs so each side has one consolidated dropdown.
  const jiraProjectsQuery = useQuery({
    ...listProjectsOptions({ path: { provider: "jira" } }),
    enabled: open && connectedProviders.has("jira"),
  });
  const taigaProjectsQuery = useQuery({
    ...listProjectsOptions({ path: { provider: "taiga" } }),
    enabled: open && connectedProviders.has("taiga"),
  });
  const slackChannelsQuery = useQuery({
    ...listChannelsOptions({ path: { provider: "slack" } }),
    enabled: open && connectedProviders.has("slack"),
  });
  const discordChannelsQuery = useQuery({
    ...listChannelsOptions({ path: { provider: "discord" }, query: { type: "text" } }),
    enabled: open && connectedProviders.has("discord"),
  });
  const discordVoiceChannelsQuery = useQuery({
    ...listChannelsOptions({ path: { provider: "discord" }, query: { type: "voice" } }),
    enabled: open && connectedProviders.has("discord") && commProvider === "discord" && voiceFeatureEnabled,
  });

  const projectsList = useMemo(
    () => [
      ...(jiraProjectsQuery.data?.scopes ?? []).map((project) => ({ ...project, provider: "jira" as const })),
      ...(taigaProjectsQuery.data?.scopes ?? []).map((project) => ({ ...project, provider: "taiga" as const })),
    ],
    [jiraProjectsQuery.data?.scopes, taigaProjectsQuery.data?.scopes],
  );
  const channelsList = useMemo(
    () => [
      ...(slackChannelsQuery.data?.scopes ?? []).map((channel) => ({ ...channel, provider: "slack" as const })),
      ...(discordChannelsQuery.data?.scopes ?? []).map((channel) => ({ ...channel, provider: "discord" as const })),
    ],
    [slackChannelsQuery.data?.scopes, discordChannelsQuery.data?.scopes],
  );
  const isProjectsLoading = jiraProjectsQuery.isLoading || taigaProjectsQuery.isLoading;
  const isChannelsLoading = slackChannelsQuery.isLoading || discordChannelsQuery.isLoading;
  const isProjectsError = jiraProjectsQuery.isError || taigaProjectsQuery.isError;
  const isChannelsError = slackChannelsQuery.isError || discordChannelsQuery.isError;

  const voiceChannelsList = useMemo(
    () => discordVoiceChannelsQuery.data?.scopes ?? [],
    [discordVoiceChannelsQuery.data?.scopes],
  );
  const selectedVoiceChannelName = useMemo(() => {
    if (!selectedVoiceChannelId) return "";
    return voiceChannelsList.find((c) => c.id === selectedVoiceChannelId)?.name ?? "";
  }, [selectedVoiceChannelId, voiceChannelsList]);

  // Reset or initialize on open
  useEffect(() => {
    if (open) {
      setErrorMsg(null);
      if (prefill) {
        if (prefill.pm_provider) setPmProvider(prefill.pm_provider);
        if (prefill.comm_provider) setCommProvider(prefill.comm_provider);
        setSelectedProjectId(prefill.project_id ?? null);
        setSelectedProjectName("");
        setProjectName(prefill.name ?? "");
        setSelectedChannelId(prefill.channel_id ?? null);
        setSelectedChannelName("");
        setSelectedVoiceChannelId("");
        setAmbientEnabled(false);
        setActiveSync(true);
      } else if (editProject) {
        if (editProject.pm_provider) {
          setPmProvider(editProject.pm_provider);
        }
        setSelectedProjectId(editProject.id);
        setSelectedProjectName("");
        setProjectName(editProject.name || "");

        // Find existing mapping if present
        const existing = (mappingsData || []).find(
          (m) => m.project_id === editProject.id || (editProject.pm_provider && m.pm_provider === editProject.pm_provider && m.project_id === editProject.id)
        );
        if (existing) {
          if (existing.comm_provider === "slack" || existing.comm_provider === "discord") {
            setCommProvider(existing.comm_provider);
          }
          setSelectedChannelId(existing.channel_id);
          setSelectedVoiceChannelId(existing.voice_channel_id || "");
          setAmbientEnabled(Boolean(existing.ambient_enabled));
          setActiveSync(existing.active);
        } else {
          setSelectedVoiceChannelId("");
          setAmbientEnabled(false);
        }
      } else {
        if (connectedProviders.has("taiga") && !connectedProviders.has("jira")) {
          setPmProvider("taiga");
        }
        if (connectedProviders.has("discord") && !connectedProviders.has("slack")) {
          setCommProvider("discord");
        }
        setSelectedVoiceChannelId("");
        setAmbientEnabled(false);
      }
    } else {
      setSelectedProjectId(null);
      setSelectedProjectName("");
      setProjectName("");
      setSelectedChannelId(null);
      setSelectedChannelName("");
      setSelectedVoiceChannelId("");
      setAmbientEnabled(false);
    }
  }, [open, connectedProviders, editProject, mappingsData, prefill]);

  useEffect(() => {
    if (commProvider === "slack") {
      setSelectedVoiceChannelId("");
      setAmbientEnabled(false);
    }
  }, [commProvider]);

  // Sync channel name once channelsList loads or selectedChannelId changes
  useEffect(() => {
    if (selectedChannelId && channelsList.length > 0) {
      const ch = channelsList.find((c) => c.provider === commProvider && c.id === selectedChannelId);
      if (ch) {
        setSelectedChannelName(ch.name);
      }
    }
  }, [selectedChannelId, commProvider, channelsList]);

  // Sync project name once projectsList loads or selectedProjectId changes
  useEffect(() => {
    if (selectedProjectId && projectsList.length > 0) {
      const pj = projectsList.find((p) => p.provider === pmProvider && p.id === selectedProjectId);
      if (pj) {
        setSelectedProjectName(pj.name);
      }
    }
  }, [selectedProjectId, pmProvider, projectsList]);

  // Mutation to save project mapping directly to Litestar backend
  const upsertMutation = useMutation({
    mutationFn: async (payload: UpsertProjectInput) => {
      const response = await client.put({
        security: [{ scheme: "bearer", type: "http" }],
        url: "/api/projects",
        body: payload,
      });
      if (response.error) {
        throw response.error;
      }
      return response.data as ProjectMappingItem;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: ["projectMappings"],
      });
      if (data?.uuid) {
        queryClient.invalidateQueries({
          queryKey: ["projectMapping", data.uuid],
        });
      }
      queryClient.invalidateQueries({
        queryKey: listProjectsQueryKey({ path: { provider: pmProvider } }),
      });
      if (onCreated) {
        onCreated(projectName.trim() || data?.project_name || selectedProjectName || "Project", selectedChannelName || "Channel");
      }
      onOpenChange(false);
    },
    onError: (err: any) => {
      const msg = err?.detail || err?.message || "Failed to plug in project";
      setErrorMsg(typeof msg === "string" ? msg : JSON.stringify(msg));
    },
  });

  const handleSave = () => {
    if (!selectedProjectId || !selectedChannelId) return;
    setErrorMsg(null);
    upsertMutation.mutate({
      project_name: projectName.trim() || undefined,
      pm_provider: pmProvider,
      project_id: selectedProjectId,
      comm_provider: commProvider,
      channel_id: selectedChannelId,
      voice_channel_id: commProvider === "discord" ? selectedVoiceChannelId || null : null,
      ambient_enabled:
        commProvider === "discord" && Boolean(selectedVoiceChannelId)
          ? ambientEnabled
          : false,
      active: activeSync,
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full rounded-[28px] bg-canvas p-6 text-ink sm:max-w-xl sm:rounded-l-[32px] sm:rounded-r-none sm:p-8"
      >
        <SheetHeader className="p-0">
          <div className="flex items-center justify-between gap-3">
            <SheetTitle className="text-xl font-bold tracking-tight text-ink font-display">
              {editProject ? "Edit project" : "Create project"}
            </SheetTitle>
            <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              className="shrink-0"
              disabled={!selectedProjectId || !selectedChannelId || upsertMutation.isPending}
              onClick={handleSave}
            >
              {upsertMutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin mr-2" />
                  {editProject ? "Saving…" : "Creating…"}
                </>
              ) : (
                <>
                  <Check className="size-4 mr-1.5" />
                  {editProject ? "Save changes" : "Create project"}
                </>
              )}
            </Button>
              <SheetClose
                aria-label="Close"
                className="grid size-10 place-items-center rounded-full text-ink-muted transition hover:bg-hairline hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-5" />
              </SheetClose>
            </div>
          </div>
        </SheetHeader>

        <div className="mt-4 grid grid-cols-1 items-center gap-3">
          <div className="space-y-1">
            <label
              htmlFor="project-name"
              className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              Project name
            </label>
            <input
              id="project-name"
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              placeholder="Give this connection a name"
              className="h-10 w-full rounded-2xl border border-hairline bg-canvas px-4 text-sm font-semibold text-ink shadow-press outline-none transition placeholder:font-normal placeholder:text-ink-muted focus:border-[#7352f0] focus:ring-2 focus:ring-[#7352f0]/15"
            />
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Status
            </span>
            <div className="flex justify-start">
              <div className="flex rounded-full bg-canvas p-0.5 shadow-press" role="group" aria-label="Connection status">
              <button
                type="button"
                aria-pressed={activeSync}
                onClick={() => setActiveSync(true)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  activeSync ? "bg-[var(--color-success)] text-white shadow-soft" : "text-ink-muted hover:text-ink"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                aria-pressed={!activeSync}
                onClick={() => setActiveSync(false)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  !activeSync ? "bg-canvas text-ink shadow-soft" : "text-ink-muted hover:text-ink"
                }`}
              >
                Inactive
              </button>
              </div>
            </div>
          </div>
        </div>

        {/* Board */}
        <div className="grid grid-cols-1 gap-3">
            {/* Project (Left) */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Project</h3>

              <div className="space-y-2">
                {isProjectsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-14 rounded-2xl bg-canvas shadow-press animate-pulse"
                      />
                    ))}
                  </div>
                ) : connectedProviders.size === 0 ? (
                  <div className="p-4 rounded-xl border border-hairline text-center space-y-2">
                    <p className="text-xs text-ink-muted">
                      Connect Jira or Taiga to choose a project.
                    </p>
                    <a
                      href="/admin/settings"
                      className="inline-block text-xs font-semibold text-[#4f7cff] hover:underline"
                    >
                      Connect in Settings →
                    </a>
                  </div>
                ) : isProjectsError ? (
                  <div className="p-4 rounded-xl border border-hairline text-center text-xs text-[var(--color-danger)]">
                    Failed to fetch projects.
                  </div>
                ) : projectsList.length === 0 ? (
                  <div className="p-4 rounded-xl border border-hairline text-center text-xs text-ink-muted">
                    No projects found.
                  </div>
                ) : (
                  <>
                    <Select
                      value={selectedProjectId ? `${pmProvider}:${selectedProjectId}` : ""}
                      onValueChange={(value) => {
                        const [provider, ...idParts] = (value ?? "").split(":");
                        const id = idParts.join(":");
                        const project = projectsList.find((item) => item.provider === provider && item.id === id);
                        setPmProvider(provider as "jira" | "taiga");
                        setSelectedProjectId(id || null);
                        setSelectedProjectName(project?.name ?? "");
                      }}
                    >
                      <SelectTrigger className="h-10 w-full rounded-xl border border-hairline bg-canvas py-2">
                        <SelectValue placeholder="Select a project…">
                          {selectedProjectName ? (
                            <div className="flex min-w-0 items-center gap-2 text-left">
                              <ProviderIcon provider={pmProvider} />
                              <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-ink">{selectedProjectName}</p>
                              </div>
                            </div>
                          ) : null}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="w-[var(--anchor-width)]">
                        {projectsList.map((project) => {
                          const alreadyPlugged = existingProjectKeys.has(`${project.provider}:${project.id}`);
                          return (
                            <SelectItem key={`${project.provider}:${project.id}`} value={`${project.provider}:${project.id}`} disabled={alreadyPlugged}>
                              <div className="flex min-w-0 items-center gap-2 text-left">
                                <ProviderIcon provider={project.provider} />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold">{project.name}</p>
                                  <p className="text-xs text-ink-muted">{project.id}</p>
                                </div>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </>
                )}
              </div>
            </div>

            {/* Channel (Right) */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Channel</h3>

              <div className="space-y-2">
                {isChannelsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-14 rounded-2xl bg-canvas shadow-press animate-pulse"
                      />
                    ))}
                  </div>
                ) : connectedProviders.size === 0 ? (
                  <div className="p-4 rounded-xl border border-hairline text-center space-y-2">
                    <p className="text-xs text-ink-muted">
                      Connect Slack or Discord to choose a channel.
                    </p>
                    <a
                      href="/admin/settings"
                      className="inline-block text-xs font-semibold text-[#4f7cff] hover:underline"
                    >
                      Connect in Settings →
                    </a>
                  </div>
                ) : isChannelsError ? (
                  <div className="p-4 rounded-xl border border-hairline text-center text-xs text-[var(--color-danger)]">
                    Failed to fetch channels.
                  </div>
                ) : channelsList.length === 0 ? (
                  <div className="p-4 rounded-xl border border-hairline text-center text-xs text-ink-muted">
                    No channels found.
                  </div>
                ) : (
                  <>
                    <Select
                      value={selectedChannelId ? `${commProvider}:${selectedChannelId}` : ""}
                      onValueChange={(value) => {
                        const [provider, ...idParts] = (value ?? "").split(":");
                        const id = idParts.join(":");
                        const channel = channelsList.find((item) => item.provider === provider && item.id === id);
                        setCommProvider(provider as "slack" | "discord");
                        setSelectedChannelId(id || null);
                        setSelectedChannelName(channel?.name ?? "");
                      }}
                    >
                      <SelectTrigger className="h-10 w-full rounded-xl border border-hairline bg-canvas py-2">
                        <SelectValue placeholder="Select a channel…">
                          {selectedChannelName ? (
                            <div className="flex min-w-0 items-center gap-2 text-left">
                              <ProviderIcon provider={commProvider} />
                              <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-ink">{selectedChannelName}</p>
                              </div>
                            </div>
                          ) : null}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent className="w-[var(--anchor-width)]">
                        {channelsList.map((channel) => (
                          <SelectItem key={`${channel.provider}:${channel.id}`} value={`${channel.provider}:${channel.id}`}>
                            <div className="flex min-w-0 items-center gap-2 text-left">
                              <ProviderIcon provider={channel.provider} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold">
                                  {channel.name.startsWith("#") ? channel.name : `#${channel.name}`}
                                </p>
                                <p className="text-xs text-ink-muted">{channel.id}</p>
                              </div>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </>
                )}
              </div>
            </div>

            {/* AI Voice & Daily Standups */}
            {selectedChannelId && commProvider === "discord" && (
              <div className="mt-2 rounded-2xl border border-indigo-500/25 bg-gradient-to-br from-indigo-950/15 via-canvas to-canvas p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
                      <Volume2 size={14} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink">AI Voice &amp; Daily Standups</p>
                      <p className="text-[10px] text-ink-muted">Discord WebRTC — optional</p>
                    </div>
                  </div>
                  {voiceFeatureEnabled ? (
                    <Badge variant="outline" className="border-indigo-500/30 bg-indigo-500/10 text-indigo-400 text-[10px]">
                      <Sparkles size={10} className="mr-1" />AI Ready
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-ink-muted text-[10px]">Disabled</Badge>
                  )}
                </div>

                {voiceFeatureEnabled ? (
                  <>
                    {discordVoiceChannelsQuery.isLoading ? (
                      <div className="h-10 rounded-xl bg-canvas shadow-press animate-pulse" />
                    ) : (
                      <Select
                        value={selectedVoiceChannelId || "__none__"}
                        onValueChange={(value) => {
                          const next = !value || value === "__none__" ? "" : value;
                          setSelectedVoiceChannelId(next);
                          if (!next) setAmbientEnabled(false);
                        }}
                      >
                        <SelectTrigger className="h-10 w-full rounded-xl border border-hairline bg-canvas py-2">
                          <SelectValue placeholder="No voice channel (text only)">
                            {selectedVoiceChannelId ? (
                              <div className="flex min-w-0 items-center gap-2 text-left">
                                <Volume2 className="size-3.5 shrink-0 text-indigo-400" />
                                <span className="truncate text-sm font-semibold text-ink">
                                  {selectedVoiceChannelName || selectedVoiceChannelId}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-ink-muted">No voice channel (text only)</span>
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent className="w-[var(--anchor-width)]">
                          <SelectItem value="__none__">
                            <span className="text-ink-muted">No voice channel (text only)</span>
                          </SelectItem>
                          {voiceChannelsList.map((vc) => (
                            <SelectItem key={vc.id} value={vc.id}>
                              <div className="flex min-w-0 items-center gap-2 text-left">
                                <Volume2 className="size-3.5 shrink-0 text-indigo-400" />
                                <div className="min-w-0">
                                  <p className="truncate font-semibold">{vc.name}</p>
                                  <p className="text-xs text-ink-muted">{vc.id}</p>
                                </div>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    <div
                      className={`flex items-start justify-between rounded-xl border p-3 transition-colors ${
                        !selectedVoiceChannelId
                          ? "border-hairline/60 bg-canvas/30 opacity-60"
                          : "border-indigo-500/20 bg-indigo-500/[0.04]"
                      }`}
                    >
                      <div className="space-y-0.5 pr-3">
                        <div className="flex items-center gap-1.5">
                          <Bot size={13} className="text-indigo-400" />
                          <span className="text-xs font-medium text-ink">
                            Always-On Ambient Voice Assistant
                          </span>
                          {ambientEnabled && selectedVoiceChannelId && (
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-ink-muted leading-relaxed">
                          AI bot resides in this voice channel to transcribe blockers and lead Daily Scrums.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={ambientEnabled}
                        disabled={!selectedVoiceChannelId}
                        onClick={() => setAmbientEnabled((p) => !p)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                          ambientEnabled && selectedVoiceChannelId
                            ? "bg-gradient-to-r from-indigo-500 to-purple-600"
                            : "bg-hairline"
                        } ${!selectedVoiceChannelId ? "cursor-not-allowed opacity-40" : ""}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ${
                            ambientEnabled && selectedVoiceChannelId ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-ink-muted">Voice standup capabilities are currently disabled.</p>
                )}
              </div>
            )}

            {selectedChannelId && commProvider === "slack" && (
              <div className="mt-2 rounded-2xl border border-hairline/80 bg-canvas/40 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock size={13} className="text-amber-400" />
                    <span className="text-xs font-semibold text-ink">AI Voice Standups (Zoom)</span>
                  </div>
                  <Badge variant="outline" className="border-amber-500/30 bg-amber-500/10 text-amber-400 text-[10px]">
                    Coming Soon
                  </Badge>
                </div>
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  Live audio scrum facilitation for Slack will be enabled with the upcoming Zoom integration.
                </p>
              </div>
            )}
        </div>

        {errorMsg && (
          <div className="mt-3 p-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs text-[var(--color-danger)] flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

      </SheetContent>
    </Sheet>
  );
}
