import { integrationProviderById } from "@/lib/integrations";

export function PlatformTag({
  provider,
  identifier,
}: {
  provider?: string | null;
  identifier?: string | null;
}) {
  if (!provider || !identifier) return <span className="text-ink-muted">—</span>;

  const meta = integrationProviderById[provider];

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="grid size-5 shrink-0 place-items-center overflow-hidden">
        {meta?.logo ? (
          <img
            src={meta.logo}
            alt=""
            aria-hidden="true"
            className="size-3.5 object-contain"
          />
        ) : (
          <span className="text-[10px] font-bold uppercase text-ink-muted">
            {provider.slice(0, 1)}
          </span>
        )}
      </span>
      <span className="truncate text-sm font-medium text-ink">{identifier}</span>
    </div>
  );
}
