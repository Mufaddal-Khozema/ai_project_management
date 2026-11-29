"use client";

import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import {
  listChannelMembersOptions,
  listChannelsOptions,
  listProjectMembersOptions,
  listProjectsOptions,
  useListIntegrationsQuery,
  useListProjectMappingsQuery,
  useListWorkspaceUsersQuery,
} from "@/lib/api/@tanstack/react-query.gen";
import type {
  IntegrationMember,
  IntegrationScope,
  ProjectResponse,
  WorkspaceMemberResponse,
} from "@/lib/api/types.gen";
import { UsersTable, type ProjectAccess, type UserItem } from "@/components/UsersTable";

const PROJECT_MANAGEMENT_PROVIDERS = new Set(["jira", "taiga"]);
const COMMUNICATION_PROVIDERS = new Set(["slack", "discord"]);

type Member = IntegrationMember & { provider: string };
type Scope = IntegrationScope & { provider: string };
type ScopeMembership = Scope & { members: IntegrationMember[] };

function initialsOf(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?"
  );
}

function matchesWorkspaceUser(user: WorkspaceMemberResponse, member: Member) {
  const isCommunicationMember = COMMUNICATION_PROVIDERS.has(member.provider);
  const provider = isCommunicationMember
    ? user.communication
    : user.project_management;
  const identifier = isCommunicationMember
    ? user.communication_identifier
    : user.project_management_identifier;

  return Boolean(member.id) && provider === member.provider && identifier === member.id;
}

function workspaceUserToRow(
  user: WorkspaceMemberResponse,
  projects: ProjectAccess[],
): UserItem {
  const name = user.name || user.email || "Member";

  return {
    id: String(user.user_id),
    name,
    email: user.email || undefined,
    initials: initialsOf(name),
    role: user.role || "member",
    team: user.role || "member",
    status: user.status || "offline",
    communication: user.communication,
    communicationIdentifier: user.communication_identifier,
    projectManagement: user.project_management,
    projectManagementIdentifier: user.project_management_identifier,
    projects,
    expiresAt: user.expires_at,
    acceptedAt: user.accepted_at,
    createdBy: user.created_by,
    createdAt: user.created_at,
  };
}

function mappingName(mapping: ProjectResponse) {
  return mapping.project_name || mapping.project_slug || mapping.project_id;
}

export default function UsersPage() {
  const integrationsQuery = useListIntegrationsQuery();
  const workspaceUsersQuery = useListWorkspaceUsersQuery();
  const projectMappingsQuery = useListProjectMappingsQuery();

  const connectedProviders = (integrationsQuery.data?.integrations ?? [])
    .filter((integration) => integration.status === "connected")
    .map((integration) => integration.provider);
  const projectProviders = connectedProviders.filter((provider) =>
    PROJECT_MANAGEMENT_PROVIDERS.has(provider),
  );
  const communicationProviders = connectedProviders.filter((provider) =>
    COMMUNICATION_PROVIDERS.has(provider),
  );
  const persistedMappings = useMemo(
    () => projectMappingsQuery.data ?? [],
    [projectMappingsQuery.data],
  );

  const projectScopesQueries = useQueries({
    queries: projectProviders.map((provider) =>
      ({
        ...listProjectsOptions({ path: { provider } }),
        // Keep cached catalog data visible while Redis-backed requests refresh.
        staleTime: 0,
      }),
    ),
  });
  const channelScopesQueries = useQueries({
    queries: communicationProviders.map((provider) =>
      ({
        ...listChannelsOptions({ path: { provider } }),
        staleTime: 0,
      }),
    ),
  });

  const projectScopes = projectScopesQueries.flatMap((query, index) =>
    (query.data?.scopes ?? []).map((scope) => ({
      ...scope,
      provider: projectProviders[index],
    })),
  );
  const channelScopes = channelScopesQueries.flatMap((query, index) =>
    (query.data?.scopes ?? []).map((scope) => ({
      ...scope,
      provider: communicationProviders[index],
    })),
  );
  const projectScopeMembersQueries = useQueries({
    queries: projectScopes.map((scope) =>
      ({
        ...listProjectMembersOptions({
          path: { provider: scope.provider, project_id: scope.id },
        }),
        staleTime: 0,
      }),
    ),
  });
  const channelScopeMembersQueries = useQueries({
    queries: channelScopes.map((scope) =>
      ({
        ...listChannelMembersOptions({
          path: { provider: scope.provider, channel_id: scope.id },
        }),
        staleTime: 0,
      }),
    ),
  });

  const users = useMemo(() => {
    const workspaceUsers = workspaceUsersQuery.data?.members ?? [];
    const providerMembers: Member[] = [];
    const seenMemberIds = new Set<string>();

    const projectMemberships: ScopeMembership[] = projectScopes.map((scope, index) => ({
      ...scope,
      members: projectScopeMembersQueries[index].data?.members ?? [],
    }));
    const channelMemberships: ScopeMembership[] = channelScopes.map((scope, index) => ({
      ...scope,
      members: channelScopeMembersQueries[index].data?.members ?? [],
    }));

    // The old implementation first called /integrations/{provider}/members.
    // That endpoint walks every project/channel on the backend, and this page
    // then fetched those same memberships below. Build the provider catalog
    // from the membership responses we already need for access calculation.
    // This removes the duplicate provider-wide N+1 request tree.
    [...projectMemberships, ...channelMemberships].forEach((scope) => {
      scope.members.forEach((member) => {
        const key = `${scope.provider}:${member.id}`;
        if (!seenMemberIds.has(key)) {
          seenMemberIds.add(key);
          providerMembers.push({ ...member, provider: scope.provider });
        }
      });
    });
    const mappingByProject = new Map(
      persistedMappings.map((mapping) => [
        `${mapping.pm_provider}:${mapping.project_id}`,
        mapping,
      ]),
    );
    const mappingByChannel = new Map(
      persistedMappings.map((mapping) => [
        `${mapping.comm_provider}:${mapping.channel_id}`,
        mapping,
      ]),
    );

    function accessFor(pmMember?: Member, commMember?: Member) {
      const access = new Map<string, ProjectAccess>();
      const add = (key: string, value: ProjectAccess) => {
        const current = access.get(key);
        access.set(key, {
          ...current,
          ...value,
          name: current?.name || value.name,
        });
      };

      projectMemberships.forEach((scope) => {
        if (!pmMember || scope.provider !== pmMember.provider || !scope.members.some((member) => member.id === pmMember.id)) return;
        const mapping = mappingByProject.get(`${scope.provider}:${scope.id}`);
        add(mapping ? `mapping:${mapping.uuid}` : `pm:${scope.provider}:${scope.id}`, {
          name: mapping ? mappingName(mapping) : scope.name,
          pmProvider: scope.provider,
          pmProjectId: scope.id,
          mappingUuid: mapping?.uuid,
          isMapped: Boolean(mapping),
        });
      });
      channelMemberships.forEach((scope) => {
        if (!commMember || scope.provider !== commMember.provider || !scope.members.some((member) => member.id === commMember.id)) return;
        const mapping = mappingByChannel.get(`${scope.provider}:${scope.id}`);
        add(mapping ? `mapping:${mapping.uuid}` : `comm:${scope.provider}:${scope.id}`, {
          name: mapping ? mappingName(mapping) : scope.name,
          communicationProvider: scope.provider,
          communicationChannelId: scope.id,
          mappingUuid: mapping?.uuid,
          isMapped: Boolean(mapping),
        });
      });

      return Array.from(access.values());
    }

    const matchedWorkspaceUserIds = new Set<number>();
    const rows = workspaceUsers.map((workspaceUser) => {
      const pmMember = providerMembers.find(
        (member) => PROJECT_MANAGEMENT_PROVIDERS.has(member.provider) && matchesWorkspaceUser(workspaceUser, member),
      );
      const commMember = providerMembers.find(
        (member) => COMMUNICATION_PROVIDERS.has(member.provider) && matchesWorkspaceUser(workspaceUser, member),
      );
      if (!pmMember && !commMember) return workspaceUserToRow(workspaceUser, []);
      matchedWorkspaceUserIds.add(workspaceUser.user_id);
      const row = workspaceUserToRow(workspaceUser, accessFor(pmMember, commMember));
      if (pmMember) {
        row.projectManagement = pmMember.provider;
        row.projectManagementIdentifier = pmMember.id;
      }
      if (commMember) {
        row.communication = commMember.provider;
        row.communicationIdentifier = commMember.id;
      }
      return row;
    });

    providerMembers.forEach((member) => {
      if (workspaceUsers.some((user) => matchedWorkspaceUserIds.has(user.user_id) && matchesWorkspaceUser(user, member))) return;
      const isPm = PROJECT_MANAGEMENT_PROVIDERS.has(member.provider);
      const name = member.name || member.username || "Member";
      rows.push({
        id: `${member.provider}:${member.id}`,
        name,
        email: member.email || undefined,
        initials: initialsOf(name),
        role: "member",
        team: "member",
        status: "pending",
        ...(isPm
          ? { projectManagement: member.provider, projectManagementIdentifier: member.id }
          : { communication: member.provider, communicationIdentifier: member.id }),
        projects: accessFor(isPm ? member : undefined, isPm ? undefined : member),
      });
    });

    return rows;
  }, [
    workspaceUsersQuery.data,
    projectScopes,
    channelScopes,
    projectScopeMembersQueries,
    channelScopeMembersQueries,
    persistedMappings,
  ]);

  const isLoading =
    integrationsQuery.isLoading ||
    workspaceUsersQuery.isLoading ||
    projectMappingsQuery.isLoading ||
    projectScopesQueries.some((query) => query.isLoading) ||
    channelScopesQueries.some((query) => query.isLoading) ||
    projectScopeMembersQueries.some((query) => query.isLoading) ||
    channelScopeMembersQueries.some((query) => query.isLoading);
  const teamCount = new Set(users.map((user) => user.team)).size;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">Team</h1>
        <p className="mt-1 text-sm text-ink-muted">
          {isLoading ? `${users.length} workspace member${users.length === 1 ? "" : "s"} · Provider access is loading…` : `${users.length} member${users.length === 1 ? "" : "s"} across ${teamCount} team${teamCount === 1 ? "" : "s"}`}
        </p>
      </div>
      <UsersTable users={users} isLoading={isLoading} />
    </div>
  );
}
