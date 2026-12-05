"use client";

import { useState, useMemo, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useQuery, useQueries, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useListIntegrationsQuery,
  listChannelsOptions,
  listProjectMembersOptions,
} from "@/lib/api/@tanstack/react-query.gen";
import { client } from "@/lib/api";
import { ProjectsTable, type ProjectItem } from "@/components/ProjectsTable";
import {
  CreateProjectSheet,
  type ProjectPrefill,
  type ProjectMappingItem,
} from "@/components/CreateProjectSheet";
import { ProjectDetailSheet } from "@/components/ProjectDetailSheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertCircle, Loader2, Trash2, X } from "lucide-react";

function ProjectsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [isCreateOpen, setIsCreateOpen] = useState(
    () => searchParams.get("prefill") === "1",
  );
  const prefill = useMemo<ProjectPrefill | null>(() => {
    if (searchParams.get("prefill") !== "1") return null;

    const pmProvider = searchParams.get("pm_provider");
    const commProvider = searchParams.get("comm_provider");
    return {
      name: searchParams.get("name") ?? undefined,
      pm_provider: pmProvider === "jira" || pmProvider === "taiga" ? pmProvider : undefined,
      project_id: searchParams.get("project_id") ?? undefined,
      comm_provider: commProvider === "slack" || commProvider === "discord" ? commProvider : undefined,
      channel_id: searchParams.get("channel_id") ?? undefined,
    };
  }, [searchParams]);

  const [editingProject, setEditingProject] = useState<{
    id: string;
    name?: string;
    pm_provider?: "jira" | "taiga";
  } | null>(null);
  const [archivingProject, setArchivingProject] = useState<ProjectItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const detailUuid = searchParams.get("project");

  const openDetail = (uuid: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("project", uuid);
    router.push(`/admin/projects?${params.toString()}`);
  };

  const closeDetail = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("project");
    const qs = params.toString();
    router.push(qs ? `/admin/projects?${qs}` : "/admin/projects");
  };

  const { data: integrationsData } = useListIntegrationsQuery();

  const connectedProviders = useMemo(() => {
    const connected =
      integrationsData?.integrations?.filter((i) => i.status === "connected") ??
      [];
    return new Set(connected.map((i) => i.provider));
  }, [integrationsData]);

  const { data: mappingsData, isLoading } = useQuery<ProjectMappingItem[]>({
    queryKey: ["projectMappings"],
    queryFn: async () => {
      const response = await client.get({
        security: [{ scheme: "bearer", type: "http" }],
        url: "/api/projects",
      });
      if (response.error) {
        throw response.error;
      }
      return (response.data as ProjectMappingItem[]) ?? [];
    },
  });

  const mappings = useMemo(() => mappingsData ?? [], [mappingsData]);

  const commProviders = useMemo(
    () =>
      Array.from(new Set(mappings.map((m) => m.comm_provider))).filter(Boolean),
    [mappings]
  );

  const channelQueries = useQueries({
    queries: commProviders.map((provider) => ({
      ...listChannelsOptions({ path: { provider } }),
      enabled: connectedProviders.has(provider),
      retry: false,
    })),
  });

  const channelInfo = useMemo(() => {
    const map = new Map<string, { name: string; parentName?: string }>();
    for (const query of channelQueries) {
      const provider = query.data?.provider;
      if (!provider) continue;
      for (const scope of query.data?.scopes ?? []) {
        map.set(`${provider}:${scope.id}`, {
          name: scope.name,
          parentName: scope.parent_name ?? undefined,
        });
      }
    }
    return map;
  }, [channelQueries]);

  const memberQueries = useQueries({
    queries: mappings.map((m) => ({
      ...listProjectMembersOptions({
        path: { provider: m.pm_provider, project_id: m.project_id },
      }),
      enabled: connectedProviders.has(m.pm_provider),
      retry: false,
      staleTime: 5 * 60 * 1000,
    })),
  });

  const projects: ProjectItem[] = useMemo(
    () =>
      mappings.map((m, idx) => {
        const channel = channelInfo.get(
          `${m.comm_provider}:${m.channel_id}`
        );
        const channelLabel = channel
          ? `#${channel.name.replace(/^#/, "")}`
          : m.channel_id;
        const commIdentifier = channel?.parentName
          ? `${channel.parentName} · ${channelLabel}`
          : channelLabel;
        const members = memberQueries[idx]?.data?.members ?? [];
        return {
          uuid: m.uuid,
          id: m.project_id,
          name: m.project_name || m.project_slug || `Project ${m.project_id}`,
          pmProvider: m.pm_provider,
          pmIdentifier: m.project_slug || m.project_id,
          commProvider: m.comm_provider,
          commIdentifier,
          channelId: m.channel_id,
          voiceChannelId: m.voice_channel_id ?? null,
          ambientEnabled: Boolean(m.ambient_enabled),
          active: m.active,
          members: members.map((member) => ({
            id: member.id,
            name: member.name || member.username || member.email || "Member",
            avatar: member.avatar || undefined,
          })),
        };
      }),
    [mappings, channelInfo, memberQueries]
  );

  const toggleActiveMutation = useMutation({
    mutationFn: async (project: ProjectItem) => {
      if (!project.channelId) return null;
      setActionError(null);
      const nextActive = project.active === false;
      const response = await client.put({
        security: [{ scheme: "bearer", type: "http" }],
        url: "/api/projects",
        body: {
          project_name: project.name,
          pm_provider: project.pmProvider as "jira" | "taiga",
          project_id: project.id,
          comm_provider: project.commProvider as "slack" | "discord",
          channel_id: project.channelId,
          voice_channel_id: project.voiceChannelId ?? null,
          ambient_enabled: Boolean(project.ambientEnabled),
          active: nextActive,
        },
      });
      if (response.error) {
        throw response.error;
      }
      return response.data;
    },
    onSuccess: (_data, project) => {
      queryClient.invalidateQueries({ queryKey: ["projectMappings"] });
      if (project.uuid) {
        queryClient.invalidateQueries({ queryKey: ["projectMapping", project.uuid] });
      }
    },
    onError: (err: any) => {
      const msg = err?.detail || err?.message || "Failed to update project status";
      setActionError(typeof msg === "string" ? msg : JSON.stringify(msg));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (project: ProjectItem) => {
      if (!project.uuid) return null;
      setActionError(null);
      const response = await client.delete({
        security: [{ scheme: "bearer", type: "http" }],
        url: `/api/projects/${project.uuid}`,
      });
      if (response.error) {
        throw response.error;
      }
      return response.data;
    },
    onSuccess: (_data, project) => {
      queryClient.invalidateQueries({ queryKey: ["projectMappings"] });
      if (project.uuid) {
        queryClient.invalidateQueries({ queryKey: ["projectMapping", project.uuid] });
      }
      if (detailUuid && detailUuid === project.uuid) {
        closeDetail();
      }
      setArchivingProject(null);
    },
    onError: (err: any) => {
      const msg = err?.detail || err?.message || "Failed to archive project";
      setActionError(typeof msg === "string" ? msg : JSON.stringify(msg));
      setArchivingProject(null);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
          Projects
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          {isLoading
            ? "Loading projects…"
            : `${projects.length} project${projects.length === 1 ? "" : "s"} connected`}
        </p>
      </div>

      {actionError && (
        <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-[var(--color-danger)]">
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="rounded p-0.5 hover:bg-red-500/20"
            aria-label="Dismiss error"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <ProjectsTable
        projects={projects}
        isLoading={isLoading}
        onNewProject={() => {
          setEditingProject(null);
          setIsCreateOpen(true);
        }}
        onSelectProject={(p) => {
          if (p.uuid) openDetail(p.uuid);
        }}
        onEditProject={(p) => {
          setEditingProject({
            id: p.id,
            name: p.name,
            pm_provider: p.pmProvider as "jira" | "taiga",
          });
          setIsCreateOpen(true);
        }}
        onToggleActive={(p) => toggleActiveMutation.mutate(p)}
        onArchiveProject={(p) => setArchivingProject(p)}
      />

      <CreateProjectSheet
        open={isCreateOpen}
        onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) setEditingProject(null);
        }}
        prefill={prefill}
        editProject={editingProject}
      />

      <ProjectDetailSheet
        uuid={detailUuid}
        open={Boolean(detailUuid)}
        onOpenChange={(open) => {
          if (!open) closeDetail();
        }}
      />

      <Dialog
        open={Boolean(archivingProject)}
        onOpenChange={(open) => {
          if (!open) setArchivingProject(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Archive project link?</DialogTitle>
            <DialogDescription>
              This will unlink{" "}
              <span className="font-semibold text-ink">
                {archivingProject?.name}
              </span>{" "}
              from its channel and stop automated scrum updates.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setArchivingProject(null)}
              disabled={archiveMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => archivingProject && archiveMutation.mutate(archivingProject)}
              disabled={archiveMutation.isPending}
              className="gap-1.5"
            >
              {archiveMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
              <span>{archiveMutation.isPending ? "Archiving…" : "Archive"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-ink-muted">Loading projects…</div>}>
      <ProjectsPageContent />
    </Suspense>
  );
}
