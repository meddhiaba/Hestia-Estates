import Link from "next/link";

type ArchiveStatus = "all" | "unarchived" | "archived";

type AdminArchiveTabsProps = {
  basePath: string;
  currentArchiveStatus: ArchiveStatus;
  entityLabel: string;
  preserveParams?: Record<string, string | undefined>;
};

type TabDefinition = {
  value: ArchiveStatus;
  label: string;
  description: string;
};

const TAB_DEFINITIONS: TabDefinition[] = [
  {
    value: "unarchived",
    label: "Active",
    description: "The current working list.",
  },
  {
    value: "archived",
    label: "Archived",
    description: "Items hidden from the main flow and ready to restore.",
  },
  {
    value: "all",
    label: "All",
    description: "Everything in one place.",
  },
];

// Builds a dashboard href while preserving the current non-empty filters.
function buildArchiveHref(
  basePath: string,
  archiveStatus: ArchiveStatus,
  preserveParams: Record<string, string | undefined>,
) {
  const query = new URLSearchParams();
  query.set("page", "1");

  for (const [key, value] of Object.entries(preserveParams)) {
    if (!value || key === "archive_status" || key === "page") continue;
    query.set(key, value);
  }

  if (archiveStatus !== "unarchived") {
    query.set("archive_status", archiveStatus);
  }

  const queryString = query.toString();
  return queryString ? `${basePath}?${queryString}` : basePath;
}

// Renders quick archive navigation for admin list pages.
export default function AdminArchiveTabs({
  basePath,
  currentArchiveStatus,
  entityLabel,
  preserveParams = {},
}: AdminArchiveTabsProps) {
  return (
    <section className="rounded-3xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-sm font-semibold text-gray-900">Archive views</p>
          <p className="text-xs text-gray-500">
            Switch between active, archived, and full {entityLabel} lists without losing your other filters.
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-3">
          {TAB_DEFINITIONS.map((tab) => {
            const isActive = currentArchiveStatus === tab.value;
            const href = buildArchiveHref(basePath, tab.value, preserveParams);

            return (
              <Link
                key={tab.value}
                href={href}
                className={`rounded-2xl border px-4 py-3 text-left transition ${
                  isActive
                    ? "border-brand bg-brand/10 text-brand"
                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                }`}
              >
                <div className="text-sm font-semibold">{tab.label}</div>
                <div className="text-xs opacity-80">{tab.description}</div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
