"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  FolderKanban,
  Users,
  Settings,
  ChevronsUpDown,
  LogOut,
  Check,
} from "lucide-react";
import { useEffect, useRef, useState, useMemo } from "react";
import { UserMenu } from "@/components/UserMenu";
import { Orb } from "@/components/landing/orb";
import { Threads } from "@/components/landing/threads";
import { ThemeIcon } from "@/components/landing/icons";
import { useTheme } from "@/components/landing/use-theme";
import { StorageKeys } from "@/constants";
import { useQueryClient } from "@tanstack/react-query";
import { useListWorkspacesQuery } from "@/lib/api/@tanstack/react-query.gen";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const nav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

function isActive(pathname: string, href: string) {
  return (
    pathname === href ||
    (href !== "/admin" && pathname.startsWith(href))
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const shellRef = useRef<HTMLDivElement>(null);
  const { toggleTheme, preference, setThemePreference } = useTheme();
  const queryClient = useQueryClient();

  const { data: workspacesData, isLoading: isWorkspacesLoading } = useListWorkspacesQuery();
  const workspaces = useMemo(() => workspacesData?.workspaces ?? [], [workspacesData]);

  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(StorageKeys.WORKSPACE_ID);
      if (stored) {
        setSelectedWorkspaceId(stored);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (workspaces.length > 0) {
      if (!selectedWorkspaceId || !workspaces.some((w) => w.uuid === selectedWorkspaceId)) {
        const firstId = workspaces[0].uuid;
        setSelectedWorkspaceId(firstId);
        try {
          localStorage.setItem(StorageKeys.WORKSPACE_ID, firstId);
        } catch {
          // ignore
        }
      }
    }
  }, [workspaces, selectedWorkspaceId]);

  const activeWorkspace = useMemo(() => {
    return workspaces.find((w) => w.uuid === selectedWorkspaceId) ?? workspaces[0];
  }, [workspaces, selectedWorkspaceId]);

  const handleSelectWorkspace = (uuid: string) => {
    if (uuid === selectedWorkspaceId) return;
    setSelectedWorkspaceId(uuid);
    try {
      localStorage.setItem(StorageKeys.WORKSPACE_ID, uuid);
    } catch {
      // ignore
    }
    // Invalidate all workspace-scoped queries so fresh data is fetched for the new workspace
    queryClient.invalidateQueries({
      predicate: (query) => {
        const key = query.queryKey[0];
        return key !== "listWorkspaces";
      },
    });
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem(StorageKeys.TOKEN);
    } catch {
      // ignore
    }
    router.replace("/signin");
  };

  useEffect(() => {
    try {
      if (!localStorage.getItem(StorageKeys.THEME)) {
        setThemePreference("light");
      }
    } catch {
      // ignore storage failures
    }
  }, [setThemePreference, preference]);

  useEffect(() => {
    const element = shellRef.current;
    if (!element) return;

    const handleMove = (event: PointerEvent) => {
      element.style.setProperty(
        "--ex",
        ((event.clientX / window.innerWidth - 0.5) * 2).toFixed(2),
      );
      element.style.setProperty(
        "--ey",
        ((event.clientY / window.innerHeight - 0.5) * 2).toFixed(2),
      );
    };

    window.addEventListener("pointermove", handleMove);
    return () => window.removeEventListener("pointermove", handleMove);
  }, []);

  return (
    <div
      ref={shellRef}
      className="admin-app relative isolate flex h-screen max-h-screen flex-col overflow-hidden bg-canvas font-body text-ink"
    >
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link
        rel="stylesheet"
        precedence="default"
        href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;800&family=Figtree:wght@400;500;600&display=swap"
      />

      <Threads className="pointer-events-none fixed inset-0 -z-10 h-full w-full opacity-60" />

      {/* Header spanning over everything: No sticky, no background, no border, no shadow */}
      <header className="flex h-16 shrink-0 items-center justify-between px-4 pt-3 pb-1 md:px-8 md:pt-4 md:pb-2">
        <div className="flex items-center gap-3 md:px-1.5">
          <Orb size="sm" />
          <strong className="font-display text-xl font-extrabold tracking-tight">
            CoordinaAI
          </strong>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-4 md:px-4">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Switch workspace"
              className="inline-flex items-center gap-2 rounded-full bg-canvas px-3.5 py-1.5 text-[13px] font-semibold text-ink shadow-press outline-none transition-shadow hover:shadow-soft focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="size-2 rounded-full bg-[#1f9d6b]" />
              <span className="hidden sm:inline">
                {activeWorkspace ? (
                  <>
                    {activeWorkspace.company_name}
                    {activeWorkspace.plan_name ? ` · ${activeWorkspace.plan_name}` : ""}
                  </>
                ) : isWorkspacesLoading ? (
                  "Loading..."
                ) : (
                  "Workspace"
                )}
              </span>
              <span className="sm:hidden">
                {activeWorkspace ? activeWorkspace.company_name.split(" ")[0] : "Workspace"}
              </span>
              <ChevronsUpDown size={15} aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                {workspaces.map((ws) => {
                  const isCurrent = ws.uuid === (activeWorkspace?.uuid ?? selectedWorkspaceId);
                  return (
                    <DropdownMenuItem
                      key={ws.uuid}
                      className={cn(
                        "flex items-center justify-between cursor-pointer",
                        isCurrent && "font-semibold bg-canvas-muted",
                      )}
                      onClick={() => handleSelectWorkspace(ws.uuid)}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="size-2 rounded-full bg-[#1f9d6b] shrink-0" />
                        <span className="truncate">{ws.company_name}</span>
                        {ws.role && (
                          <span className="text-[10px] text-ink-muted capitalize">
                            ({ws.role})
                          </span>
                        )}
                      </div>
                      {isCurrent && <Check size={14} className="text-[#6d5ef0] shrink-0 ml-2" />}
                    </DropdownMenuItem>
                  );
                })}
                {workspaces.length === 0 && !isWorkspacesLoading && (
                  <div className="px-2 py-1.5 text-xs text-ink-muted">No workspaces found</div>
                )}
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => router.push("/admin/settings")}>
                Manage workspace
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Theme control on top */}
          <button
            type="button"
            aria-label="Switch light or dark theme"
            onClick={toggleTheme}
            className="inline-flex size-10 items-center justify-center rounded-full bg-canvas text-ink shadow-soft transition-all hover:shadow-raise active:shadow-press"
          >
            <ThemeIcon />
          </button>

          <UserMenu />
        </div>
      </header>

      {/* Main Layout Area */}
      <div className="flex flex-1 min-h-0 w-full gap-6 px-4 py-3 md:px-8 md:gap-8">
        {/* Desktop rail: Individual separated items */}
        <aside className="hidden h-full w-[84px] shrink-0 flex-col items-center justify-between py-2 px-1.5 md:flex">
          <nav aria-label="Main" className="flex flex-col items-center gap-3.5 w-full pt-1.5">
            {nav.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex w-[72px] h-[96px] flex-col items-center justify-center gap-2.5 rounded-[22px] bg-canvas text-center text-[11px] font-semibold text-ink-muted transition-all active:shadow-press",
                    active
                      ? "bg-[#5848e8] text-white shadow-[inset_4px_4px_8px_rgba(20,10,70,0.65),inset_-3px_-3px_6px_rgba(255,255,255,0.25)] hover:text-white"
                      : "shadow-soft hover:text-ink hover:shadow-raise",
                  )}
                >
                  <Icon
                    size={24}
                    className={cn(
                      "transition-transform group-hover:scale-105",
                      active ? "text-white scale-95" : "text-ink-muted group-hover:text-ink",
                    )}
                  />
                  <span
                    className={cn(
                      "text-[11px] tracking-tight leading-none",
                      active ? "text-white font-bold" : "text-ink-muted",
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Standalone logout tile at the bottom of the sidebar */}
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
            className="group mb-1 flex w-[72px] h-[96px] flex-col items-center justify-center gap-2.5 rounded-[22px] bg-canvas text-center text-[11px] font-semibold text-ink-muted shadow-soft transition-all hover:text-[#ee5a45] hover:shadow-raise active:shadow-press"
          >
            <LogOut
              size={24}
              className="text-ink-muted transition-transform group-hover:scale-105 group-hover:text-[#ee5a45]"
            />
            <span className="text-[11px] tracking-tight leading-none text-ink-muted group-hover:text-[#ee5a45]">
              Logout
            </span>
          </button>
        </aside>

        {/* Content Area with ample padding so neumorphic shadows are never clipped */}
        <main className="min-w-0 flex-1 min-h-0 overflow-y-auto px-4 pt-6 pb-20 md:pb-8">
          <div className="space-y-6">{children}</div>
        </main>
      </div>

      {/* Mobile bottom rail */}
      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-[28px] bg-canvas p-1.5 shadow-raise md:hidden"
      >
        {nav.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "grid flex-1 justify-items-center gap-1 rounded-[22px] py-2 text-[11px] font-semibold text-ink-muted transition-all",
                active && "text-ink shadow-press",
              )}
            >
              <Icon
                size={20}
                className={cn(active && "text-[#6d5ef0]")}
              />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          className="grid flex-1 justify-items-center gap-1 rounded-[22px] py-2 text-[11px] font-semibold text-ink-muted transition-all active:shadow-press hover:text-[#ee5a45]"
        >
          <LogOut size={20} className="text-ink-muted" />
          Logout
        </button>
      </nav>
    </div>
  );
}
