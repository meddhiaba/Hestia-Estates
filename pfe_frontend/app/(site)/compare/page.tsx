import { apiFetchServer } from "@/lib/api/server";
import type { ApiListSuccess } from "@/lib/api/types";
import type { Property } from "@/lib/models";
import { redirect } from "next/navigation";
import { CompareWorkspace } from "@/features/compare";

export const metadata = {
  title: "Compare Properties",
};

export const dynamic = "force-dynamic";

// Handles as string.
function asString(v: string | string[] | undefined) {
  if (Array.isArray(v)) return v[0];
  return v;
}

// Renders the compare page component.
export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const idsParam = asString(sp.ids) || "";
  const ids = idsParam
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (ids.length < 2) {
    redirect("/properties");
  }

  let data: Property[] = [];
  try {
    const res = await apiFetchServer<ApiListSuccess<Property>>(`/properties?ids=${ids.join(",")}&limit=${ids.length}`);
    data = res.data;
  } catch {
    data = [];
  }

  // Keep requested order
  const byId = new Map(data.map((p) => [p.id, p]));
  const ordered = ids.map((id) => byId.get(id)).filter(Boolean) as Property[];
  if (ordered.length < 2) {
    redirect("/properties");
  }

  return <CompareWorkspace initialIds={ids} properties={ordered} />;
}
