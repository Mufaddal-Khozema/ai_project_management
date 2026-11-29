"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Edit3, GitMerge, MoreVertical, Plus, Search, Unlink } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PreviewCard } from "@base-ui/react/preview-card";
import { cn } from "@/lib/utils";
import { integrationProviderById } from "@/lib/integrations";
import { PlatformTag } from "@/components/PlatformTag";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  listWorkspaceUsersQueryKey,
  mergeWorkspaceUserMutation,
  unmergeWorkspaceUserMutation,
} from "@/lib/api/@tanstack/react-query.gen";

export interface UserItem {
  id: string;
  name: string;
  email?: string;
  initials: string;
  role: string;
  team: string;
  status: string;
  communication?: string | null;
  communicationIdentifier?: string | null;
  projectManagement?: string | null;
  projectManagementIdentifier?: string | null;
  projects?: ProjectAccess[] | null;
  expiresAt?: string | null;
  acceptedAt?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
}

export interface ProjectAccess {
  name: string;
  pmProvider?: string;
  communicationProvider?: string;
  pmProjectId?: string;
  communicationChannelId?: string;
  mappingUuid?: string;
  isMapped?: boolean;
}

function mergeIdentityFor(user: UserItem) {
  const numericId = Number(user.id);
  if (Number.isInteger(numericId) && numericId > 0) {
    return { source_user_id: numericId };
  }
  const separator = user.id.indexOf(":");
  if (separator === -1) return null;
  const provider = user.id.slice(0, separator);
  const externalId = user.id.slice(separator + 1);
  return provider && externalId
    ? { source_provider: provider, source_external_id: externalId }
    : null;
}

function isPartialUser(user: UserItem) {
  const hasCommunication = Boolean(
    user.communication && user.communicationIdentifier,
  );
  const hasProjectManagement = Boolean(
    user.projectManagement && user.projectManagementIdentifier,
  );
  return hasCommunication !== hasProjectManagement;
}

function isMergedUser(user: UserItem) {
  return Boolean(
    user.communication &&
      user.communicationIdentifier &&
      user.projectManagement &&
      user.projectManagementIdentifier,
  );
}

function partialUserSide(user: UserItem) {
  if (!isPartialUser(user)) return null;
  return user.communication && user.communicationIdentifier
    ? "communication"
    : "project_management";
}

function UserIdentitySummary({ user }: { user: UserItem }) {
  const identities = [
    user.communication && user.communicationIdentifier
      ? { provider: user.communication, identifier: user.communicationIdentifier, label: "Comm" }
      : null,
    user.projectManagement && user.projectManagementIdentifier
      ? { provider: user.projectManagement, identifier: user.projectManagementIdentifier, label: "PM" }
      : null,
  ].filter(Boolean) as { provider: string; identifier: string; label: string }[];

  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="flex shrink-0 items-center gap-0.5">
        {identities.map(({ provider }) => {
          const meta = integrationProviderById[provider];
          return meta?.logo ? (
            <img
              key={provider}
              src={meta.logo}
              alt=""
              aria-hidden="true"
              className="size-4 object-contain"
            />
          ) : (
            <span key={provider} className="grid size-4 place-items-center text-[9px] font-bold uppercase text-ink-muted">
              {provider.slice(0, 1)}
            </span>
          );
        })}
      </span>
      <span className="min-w-0 text-left">
        <span className="block truncate font-semibold text-ink">{user.name}</span>
        <span className="block truncate text-xs text-ink-muted">
          {identities.map(({ label, identifier }, index) => (
            <span key={`${label}-${identifier}`}>
              {index > 0 ? " · " : ""}{label}: {identifier}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}

const avatarGradients = [
  "bg-gradient-to-br from-[#8b9cff] to-[#6d5ef0]",
  "bg-gradient-to-br from-[#ffb27a] to-[#f26c8a]",
  "bg-gradient-to-br from-[#6fd6b5] to-[#3ea0d6]",
  "bg-gradient-to-br from-[#c0a2f5] to-[#8466e8]",
];

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date);
}

function invitationStatus(user: UserItem) {
  const status = user.status.toLowerCase();
  if (status === "expired") {
    return { label: "Expired", detail: formatDate(user.expiresAt) };
  }
  if (status === "accepted" || status === "active") {
    return { label: "Accepted", detail: formatDate(user.acceptedAt) };
  }
  return {
    label: "Invited",
    detail: user.expiresAt ? `Expires ${formatDate(user.expiresAt)}` : "—",
  };
}

function cellClass(edge?: "left" | "right") {
  return cn(
    "bg-white/40 px-3.5 py-[1.5px] align-middle text-sm text-ink transition-colors group-hover:bg-[#6d5ef0]/10 dark:bg-white/[0.04]",
    edge === "left" && "rounded-l-2xl",
    edge === "right" && "rounded-r-2xl",
  );
}

function projectInitials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "?"
  );
}

function ProjectAccessCell({ projects }: { projects?: ProjectAccess[] | null }) {
  const router = useRouter();

  if (!projects?.length) return <span>—</span>;

  const firstProject = projects[0];
  const providerInitial = (provider?: string) =>
    provider?.slice(0, 1).toUpperCase() || "?";
  const addProjectHref = (project: ProjectAccess) => {
    const params = new URLSearchParams({ prefill: "1", name: project.name });
    if (project.pmProvider) params.set("pm_provider", project.pmProvider);
    if (project.pmProjectId) params.set("project_id", project.pmProjectId);
    if (project.communicationProvider) {
      params.set("comm_provider", project.communicationProvider);
    }
    if (project.communicationChannelId) {
      params.set("channel_id", project.communicationChannelId);
    }
    return `/admin/projects?${params.toString()}`;
  };
  const SideAvatar = ({
    provider,
    label,
    identifier,
  }: {
    provider?: string;
    label: string;
    identifier?: string;
  }) => {
    const meta = provider ? integrationProviderById[provider] : undefined;
    const tooltipText = provider
      ? identifier
      : `No ${label.toLowerCase()} access`;

    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              aria-label={tooltipText}
              className={cn(
                "inline-flex size-5 items-center justify-center text-[10px] font-bold",
                provider
                  ? "text-ink"
                  : "text-ink-muted grayscale opacity-50",
              )}
            />
          }
        >
          {provider && meta?.logo ? (
            <img src={meta.logo} alt="" aria-hidden="true" className="size-4 object-contain" />
          ) : provider ? (
            providerInitial(provider)
          ) : (
            "?"
          )}
        </TooltipTrigger>
        <TooltipContent>{tooltipText}</TooltipContent>
      </Tooltip>
    );
  };

  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <AvatarGroup className="gap-1.5">
          <Avatar size="xs">
            <AvatarFallback>
              {projectInitials(firstProject.name)}
            </AvatarFallback>
          </Avatar>
          {projects.length > 1 && (
            <AvatarGroupCount>+{projects.length - 1}</AvatarGroupCount>
          )}
        </AvatarGroup>
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={8}>
          <PreviewCard.Popup className="z-50 w-80 rounded-2xl border border-hairline bg-canvas p-3 text-ink shadow-soft">
            <div className="space-y-2">
              {projects.map((project, index) => (
                <div
                  key={`${project.name}-${index}`}
                  className="rounded-xl"
                >
                  <div className="flex items-center gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink/[0.08] text-[9px] font-bold text-ink-muted">
                      {projectInitials(project.name)}
                    </span>
                    <p className="min-w-0 truncate text-xs font-semibold">
                      {project.name}
                    </p>
                    <div className="ml-auto flex shrink-0 items-center gap-1">
                      <SideAvatar
                        provider={project.pmProvider}
                        identifier={project.pmProjectId}
                        label="PM"
                      />
                      <SideAvatar
                        provider={project.communicationProvider}
                        identifier={project.communicationChannelId}
                        label="Comm"
                      />
                      {!project.isMapped && (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <button
                                type="button"
                                aria-label={`Add ${project.name} as a project`}
                                className="grid size-6 place-items-center rounded-full bg-ink/[0.06] text-ink-muted transition-colors hover:bg-ink/[0.12] hover:text-ink"
                                onClick={() =>
                                  router.push(addProjectHref(project))
                                }
                              />
                            }
                          >
                            <Plus className="size-3.5" />
                          </TooltipTrigger>
                          <TooltipContent>Add as project</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}

export function UsersTable({ users, isLoading = false }: { users: UserItem[]; isLoading?: boolean }) {
  const [search, setSearch] = useState("");
  const [teamFilter, setTeamFilter] = useState("all");
  const [inactiveIds, setInactiveIds] = useState<Set<string>>(new Set());
  const [archivedIds, setArchivedIds] = useState<Set<string>>(new Set());
  const [mergeSource, setMergeSource] = useState<UserItem | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState("");
  const [unmergeSource, setUnmergeSource] = useState<UserItem | null>(null);
  const [unmergeProvider, setUnmergeProvider] = useState("");
  const queryClient = useQueryClient();
  const mergeMutation = useMutation(mergeWorkspaceUserMutation());
  const unmergeMutation = useMutation(unmergeWorkspaceUserMutation());
  const teams = useMemo(
    () => Array.from(new Set(users.map((u) => u.team).filter(Boolean))),
    [users],
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(
      (u) =>
        !archivedIds.has(u.id) &&
        (!q ||
          [u.name, u.email, u.role, u.team]
            .join(" ")
            .toLowerCase()
            .includes(q)) &&
        (teamFilter === "all" ||
          u.team.toLowerCase() === teamFilter.toLowerCase()),
    );
  }, [users, search, teamFilter, archivedIds]);
  const toggleActive = (id: string) =>
    setInactiveIds((current) => {
      const next = new Set(current);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const mergeTargets = useMemo(
    () =>
      users.filter(
        (user) =>
          user.id !== mergeSource?.id &&
          isPartialUser(user) &&
          (!mergeSource || partialUserSide(user) !== partialUserSide(mergeSource))
      ),
    [users, mergeSource],
  );
  const canMergeUser = (user: UserItem) => {
    const sourceSide = partialUserSide(user);
    return Boolean(
      sourceSide &&
        users.some(
          (target) =>
            target.id !== user.id &&
            partialUserSide(target) !== null &&
            partialUserSide(target) !== sourceSide,
        ),
    );
  };
  const openMerge = (user: UserItem) => {
    if (!isPartialUser(user) || !mergeIdentityFor(user) || !canMergeUser(user)) return;
    setMergeSource(user);
    setMergeTargetId("");
    mergeMutation.reset();
  };
  const closeMerge = () => {
    if (mergeMutation.isPending) return;
    setMergeSource(null);
    setMergeTargetId("");
    mergeMutation.reset();
  };
  const openUnmerge = (user: UserItem) => {
    if (!isMergedUser(user)) return;
    setUnmergeSource(user);
    setUnmergeProvider(user.communication || user.projectManagement || "");
    unmergeMutation.reset();
  };
  const closeUnmerge = () => {
    if (unmergeMutation.isPending) return;
    setUnmergeSource(null);
    setUnmergeProvider("");
    unmergeMutation.reset();
  };
  const submitUnmerge = () => {
    if (!unmergeSource || !unmergeProvider) return;
    const userId = Number(unmergeSource.id);
    if (!Number.isInteger(userId) || userId <= 0) return;
    unmergeMutation.mutate(
      { body: { user_id: userId, provider: unmergeProvider } },
      {
        onSuccess: async () => {
          await queryClient.invalidateQueries({
            queryKey: listWorkspaceUsersQueryKey(),
          });
          closeUnmerge();
        },
      },
    );
  };
  const submitMerge = () => {
    if (!mergeSource || !mergeTargetId) return;
    const target = mergeTargets.find((user) => user.id === mergeTargetId);
    if (!target) return;
    const targetIdentity = mergeIdentityFor(target);
    const identity = mergeIdentityFor(mergeSource);
    if (!targetIdentity || !identity) return;
    const targetPayload =
      "source_user_id" in targetIdentity
        ? { target_user_id: targetIdentity.source_user_id }
        : {
            target_provider: targetIdentity.source_provider,
            target_external_id: targetIdentity.source_external_id,
          };
    mergeMutation.mutate(
      {
        body: {
          ...targetPayload,
          target_name: target.name,
          target_email: target.email,
          source_name: mergeSource.name,
          source_email: mergeSource.email,
          ...identity,
        },
      },
      {
        onSuccess: async () => {
          await queryClient.invalidateQueries({
            queryKey: listWorkspaceUsersQueryKey(),
          });
          closeMerge();
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3.5">
        <label className="flex max-w-sm flex-1 cursor-text items-center gap-2.5 rounded-full bg-canvas px-4 py-2.5 text-ink-muted shadow-press">
          <Search size={16} className="shrink-0" />
          <input
            type="search"
            placeholder="Search members, roles, teams…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted outline-none"
          />
        </label>
        <div className="flex-1" />
        <Select
          value={teamFilter}
          onValueChange={(value) => value && setTeamFilter(value)}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All teams" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All teams</SelectItem>
            {teams.map((team) => (
              <SelectItem key={team} value={team}>
                {team}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <section className="overflow-x-auto rounded-[30px] bg-canvas p-2.5 shadow-press sm:p-4">
        <table className="w-full min-w-[1280px] table-fixed border-separate border-spacing-y-1.5 text-left">
          <thead>
            <tr>
              {["Name", "Email", "Role", "Communication", "Project Management", "Projects", "Invitation Status", "Created", "Actions"].map(
                (heading) => (
                  <th
                    key={heading}
                    className={cn(
                      "px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#6d5ef0]",
                      heading === "Name" && "w-[200px]",
                      heading === "Email" && "w-[225px]",
                      heading === "Role" && "w-[90px]",
                      heading === "Communication" && "w-[200px]",
                      heading === "Project Management" && "w-[200px]",
                    )}
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading && users.length === 0 && (
              <tr aria-live="polite"><td colSpan={6} className="px-3.5 py-8 text-center text-sm text-ink-muted"><span className="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-ink-muted/30 border-t-[#6d5ef0] align-[-3px]" />Loading users…</td></tr>
            )}
            {filtered.map((user, index) => {
              const invitation = invitationStatus(user);
              const inactive = inactiveIds.has(user.id);
              return (
                <tr key={user.id} className="group transition-colors">
                  <td className={cellClass("left")}>
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "grid size-5 shrink-0 place-items-center rounded-full text-[8px] font-semibold text-white",
                          avatarGradients[index % avatarGradients.length],
                        )}
                      >
                        {user.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{user.name}</p>
                      </div>
                    </div>
                  </td>
                  <td className={cellClass()}>
                    <Tooltip>
                      <TooltipTrigger
                        render={
                          <span className="block truncate text-sm text-ink-muted" />
                        }
                      >
                        {user.email || "—"}
                      </TooltipTrigger>
                      <TooltipContent>{user.email || "—"}</TooltipContent>
                    </Tooltip>
                  </td>
                  <td className={cellClass()}>
                    <span className="block truncate">{user.role || "—"}</span>
                  </td>
                  <td className={cellClass()}>
                    <PlatformTag
                      provider={user.communication}
                      identifier={user.communicationIdentifier}
                    />
                  </td>
                  <td className={cellClass()}>
                    <PlatformTag
                      provider={user.projectManagement}
                      identifier={user.projectManagementIdentifier}
                    />
                  </td>
                  <td className={cellClass()}>
                    <ProjectAccessCell projects={user.projects} />
                  </td>
                  <td className={cellClass()}>
                    <span className="block truncate font-medium">
                      {invitation.label}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-ink-muted">
                      {invitation.label === "Invited"
                        ? invitation.detail
                        : `${invitation.label.toLowerCase()} ${invitation.detail}`}
                    </span>
                  </td>
                  <td className={cellClass()}>
                    <span className="block truncate font-medium">
                      {user.createdBy || "—"}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-ink-muted">
                      {formatDate(user.createdAt)}
                    </span>
                  </td>
                  <td className={cellClass("right")}>
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={`Actions for ${user.name}`}
                        className="inline-grid size-8 place-items-center rounded-full bg-canvas text-ink-muted shadow-soft transition-all hover:text-ink hover:shadow-raise active:shadow-press outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <MoreVertical size={14} />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        className="w-40 rounded-2xl bg-canvas p-1.5 shadow-raise"
                      >
                        <DropdownMenuItem
                          onClick={() => toggleActive(user.id)}
                          className="gap-2 rounded-xl text-xs font-medium"
                        >
                          {inactive ? "Activate" : "Deactivate"}
                        </DropdownMenuItem>
                        <DropdownMenuItem className="gap-2 rounded-xl text-xs font-medium">
                          <Edit3 size={13} className="text-ink-muted" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={!isPartialUser(user) || !mergeIdentityFor(user) || !canMergeUser(user)}
                          onClick={() => openMerge(user)}
                          className="gap-2 rounded-xl text-xs font-medium"
                        >
                          <GitMerge size={13} className="text-ink-muted" />
                          Merge user
                        </DropdownMenuItem>
                        {isMergedUser(user) && (
                          <DropdownMenuItem
                            onClick={() => openUnmerge(user)}
                            className="gap-2 rounded-xl text-xs font-medium"
                          >
                            <Unlink size={13} className="text-ink-muted" />
                            Unmerge user
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() =>
                            setArchivedIds(
                              (current) => new Set(current).add(user.id),
                            )
                          }
                          variant="destructive"
                          className="gap-2 rounded-xl text-xs font-medium text-[#e0555a]"
                        >
                          <Archive size={13} />
                          Archive
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!isLoading && filtered.length === 0 && (
          <div className="py-10 text-center text-xs text-ink-muted">
            No members match your search.
          </div>
        )}
        <div className="flex items-center justify-between px-3.5 pt-3 text-xs text-ink-muted">
          <span>
            Showing {filtered.length} of {users.length - archivedIds.size} members
          </span>
        </div>
      </section>
      <Dialog
        open={Boolean(mergeSource)}
        onOpenChange={(open) => !open && closeMerge()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Merge user</DialogTitle>
            <DialogDescription>
              Link {mergeSource?.name || "this provider identity"} to an existing
              account. Provider memberships and project access remain unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Merge into
            </label>
            <Select value={mergeTargetId} onValueChange={(value) => value && setMergeTargetId(value)}>
              <SelectTrigger className="min-h-14 w-full rounded-xl border border-hairline bg-canvas py-2">
                <SelectValue placeholder="Select an account…">
                  {mergeTargetId ? (
                    <UserIdentitySummary
                      user={mergeTargets.find((target) => target.id === mergeTargetId) ?? mergeTargets[0]}
                    />
                  ) : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="w-[var(--anchor-width)]">
              {mergeTargets.map((target) => (
                <SelectItem key={target.id} value={target.id}>
                  <UserIdentitySummary user={target} />
                </SelectItem>
              ))}
              </SelectContent>
            </Select>
            {mergeMutation.error && (
              <p className="text-xs text-[#e0555a]">
                Merge failed. The identity may already be linked to another account.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeMerge} disabled={mergeMutation.isPending}>
              Cancel
            </Button>
            <Button onClick={submitMerge} disabled={!mergeTargetId || mergeMutation.isPending}>
              {mergeMutation.isPending ? "Merging…" : "Merge user"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(unmergeSource)}
        onOpenChange={(open) => !open && closeUnmerge()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unmerge user</DialogTitle>
            <DialogDescription>
              Move one provider identity into a separate workspace member. The
              remaining identity will stay on {unmergeSource?.name || "this user"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Identity to separate
            </label>
            <Select
              value={unmergeProvider}
              onValueChange={(value) => value && setUnmergeProvider(value)}
            >
              <SelectTrigger className="w-full rounded-xl border border-hairline bg-canvas">
                <SelectValue placeholder="Select an identity…" />
              </SelectTrigger>
              <SelectContent>
                {unmergeSource?.communication && (
                  <SelectItem value={unmergeSource.communication}>
                    Communication · {unmergeSource.communicationIdentifier}
                  </SelectItem>
                )}
                {unmergeSource?.projectManagement && (
                  <SelectItem value={unmergeSource.projectManagement}>
                    Project management · {unmergeSource.projectManagementIdentifier}
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
            {unmergeMutation.error && (
              <p className="text-xs text-[#e0555a]">
                Unmerge failed. Please refresh and try again.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeUnmerge} disabled={unmergeMutation.isPending}>
              Cancel
            </Button>
            <Button onClick={submitUnmerge} disabled={!unmergeProvider || unmergeMutation.isPending}>
              {unmergeMutation.isPending ? "Unmerging…" : "Unmerge user"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
