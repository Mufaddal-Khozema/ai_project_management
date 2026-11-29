"use client";

import { useState, useMemo } from "react";
import {
  Search,
  Plus,
  MoreVertical,
  Pencil,
  PauseCircle,
  Archive,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PlatformTag } from "@/components/PlatformTag";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ProjectMember {
  id: string;
  name: string;
  avatar?: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  pmProvider: string;
  pmIdentifier: string;
  commProvider: string;
  commIdentifier: string;
  members: ProjectMember[];
}

const avatarGradients = [
  "bg-gradient-to-br from-[#8b9cff] to-[#6d5ef0]",
  "bg-gradient-to-br from-[#ffb27a] to-[#f26c8a]",
  "bg-gradient-to-br from-[#6fd6b5] to-[#3ea0d6]",
  "bg-gradient-to-br from-[#c0a2f5] to-[#8466e8]",
];

function initialsOf(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function MemberAvatar({
  member,
  index,
}: {
  member: ProjectMember;
  index: number;
}) {
  return (
    <span
      title={member.name}
      className={cn(
        "grid size-5 flex-none place-items-center overflow-hidden rounded-full border-2 border-canvas text-[8px] font-semibold text-white",
        avatarGradients[index % avatarGradients.length]
      )}
    >
      {member.avatar ? (
        <img
          src={member.avatar}
          alt={member.name}
          referrerPolicy="no-referrer"
          className="size-full object-cover"
        />
      ) : (
        initialsOf(member.name || "?")
      )}
    </span>
  );
}

export function ProjectsTable({
  projects,
  onNewProject,
  onEditProject,
  isLoading = false,
}: {
  projects: ProjectItem[];
  onNewProject?: () => void;
  onEditProject?: (project: ProjectItem) => void;
  isLoading?: boolean;
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const haystack = [
        p.name,
        p.pmProvider,
        p.pmIdentifier,
        p.commProvider,
        p.commIdentifier,
        ...p.members.map((m) => m.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [projects, search]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3.5">
        <label className="flex max-w-sm flex-1 cursor-text items-center gap-2.5 rounded-full bg-canvas px-4 py-2.5 text-ink-muted shadow-press">
          <Search size={16} className="shrink-0 text-ink-muted" />
          <input
            type="search"
            placeholder="Search projects, platforms, members…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted outline-none"
          />
        </label>

        <div className="flex-1" />

        <Button onClick={onNewProject}>
          <Plus />
          New project
        </Button>
      </div>

      {/* Table Section */}
      <section className="overflow-x-auto rounded-[30px] bg-canvas p-2.5 shadow-press sm:p-4">
        <table className="w-full min-w-[860px] border-separate border-spacing-y-1.5 text-left">
          <thead>
            <tr>
              <th className="px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#6d5ef0]">
                Project
              </th>
              <th className="px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#6d5ef0]">
                Communication
              </th>
              <th className="px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#6d5ef0]">
                Project management
              </th>
              <th className="px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#6d5ef0]">
                Members
              </th>
              <th className="px-3.5 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-[#6d5ef0]">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading && projects.length === 0 && (
              <tr aria-live="polite"><td colSpan={5} className="px-3.5 py-8 text-center text-sm text-ink-muted"><span className="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-ink-muted/30 border-t-[#6d5ef0] align-[-3px]" />Loading projects…</td></tr>
            )}
            {filtered.map((p) => (
              <tr
                key={`${p.pmProvider}-${p.id}`}
                className="group transition-colors"
              >
                {/* Project */}
                <td className="rounded-l-2xl bg-white/40 px-3.5 py-[3px] align-middle transition-colors group-hover:bg-[#6d5ef0]/10 dark:bg-white/[0.04]">
                  <span className="font-semibold text-ink">{p.name}</span>
                </td>

                {/* Communication */}
                <td className="bg-white/40 px-3.5 py-[3px] align-middle transition-colors group-hover:bg-[#6d5ef0]/10 dark:bg-white/[0.04]">
                  <PlatformTag
                    provider={p.commProvider}
                    identifier={p.commIdentifier}
                  />
                </td>

                {/* Project management */}
                <td className="bg-white/40 px-3.5 py-[3px] align-middle transition-colors group-hover:bg-[#6d5ef0]/10 dark:bg-white/[0.04]">
                  <PlatformTag
                    provider={p.pmProvider}
                    identifier={p.pmIdentifier}
                  />
                </td>

                {/* Members */}
                <td className="bg-white/40 px-3.5 py-[3px] align-middle transition-colors group-hover:bg-[#6d5ef0]/10 dark:bg-white/[0.04]">
                  {p.members.length > 0 ? (
                    <div className="flex items-center">
                      <div className="flex -space-x-2">
                        {p.members.slice(0, 4).map((member, i) => (
                          <MemberAvatar
                            key={member.id}
                            member={member}
                            index={i}
                          />
                        ))}
                      </div>
                      {p.members.length > 4 && (
                        <span className="ml-2 text-xs font-semibold text-ink-muted">
                          +{p.members.length - 4}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-ink-muted">No members</span>
                  )}
                </td>

                {/* Actions */}
                <td className="rounded-r-2xl bg-white/40 px-3.5 py-[3px] align-middle text-right transition-colors group-hover:bg-[#6d5ef0]/10 dark:bg-white/[0.04]">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label="Actions"
                      className="inline-grid size-9 place-items-center rounded-full bg-canvas text-ink-muted shadow-soft transition-all hover:text-ink hover:shadow-raise active:shadow-press outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <MoreVertical size={16} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="w-40 rounded-2xl bg-canvas p-1.5 shadow-raise"
                    >
                      <DropdownMenuItem
                        onClick={() => onEditProject?.(p)}
                        className="gap-2 rounded-xl text-xs font-medium"
                      >
                        <Pencil size={14} className="text-ink-muted" />
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-2 rounded-xl text-xs font-medium">
                        <PauseCircle size={14} className="text-ink-muted" />
                        Inactive
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        className="gap-2 rounded-xl text-xs font-medium text-[#e0555a]"
                      >
                        <Archive size={14} />
                        Archive
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {!isLoading && filtered.length === 0 && (
          <div className="py-10 text-center text-xs text-ink-muted">
            No projects match your search.
          </div>
        )}

        <div className="flex items-center justify-between px-3.5 pt-3 text-xs text-ink-muted">
          <span>
            Showing {filtered.length} of {projects.length} projects
          </span>
        </div>
      </section>
    </div>
  );
}
