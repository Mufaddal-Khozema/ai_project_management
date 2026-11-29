"use client";

import { useState, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueries } from "@tanstack/react-query";
import {
  useListIntegrationsQuery,
  listChannelsOptions,
  listProjectMembersOptions,
} from "@/lib/api/@tanstack/react-query.gen";
import { client } from "@/lib/api/client.gen";
import { ProjectsTable, type ProjectItem } from "@/components/ProjectsTable";
import {
  CreateProjectSheet,
  type ProjectPrefill,
  type ProjectMappingItem,
} from "@/components/CreateProjectSheet";

export default function ProjectsPage() {
  const searchParams = useSearchParams();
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
      const response = await client.get({ url: "/api/projects" });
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
          id: m.project_id,
          name: m.project_name || m.project_slug || `Project ${m.project_id}`,
          pmProvider: m.pm_provider,
          pmIdentifier: m.project_slug || m.project_id,
          commProvider: m.comm_provider,
          commIdentifier,
          members: members.map((member) => ({
            id: member.id,
            name: member.name || member.username || member.email || "Member",
            avatar: member.avatar || undefined,
          })),
        };
      }),
    [mappings, channelInfo, memberQueries]
  );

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

      <ProjectsTable
        projects={projects}
        isLoading={isLoading}
        onNewProject={() => {
          setEditingProject(null);
          setIsCreateOpen(true);
        }}
        onEditProject={(p) => {
          setEditingProject({
            id: p.id,
            name: p.name,
            pm_provider: p.pmProvider as "jira" | "taiga",
          });
          setIsCreateOpen(true);
        }}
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
    </div>
  );
}
