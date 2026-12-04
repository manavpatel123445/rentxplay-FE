import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ApiError, api } from "@/lib/api/client";

export type CategorySpecField = {
  key: string;
  label: string;
  type: "text" | "number" | "boolean";
};

export type ApiCategory = {
  id: string;
  slug: string;
  name: string;
  specSchema: CategorySpecField[];
  rulesNote: string | null;
};

export type ApiCategoryGroup = {
  slug: string;
  name: string;
  categories: ApiCategory[];
};

const BUILD_WITHOUT_API = process.env.NEXT_PHASE === "phase-production-build" && !process.env.API_URL;
export const CATEGORIES_TAG = "categories";

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (o: Json, key: string) => (typeof o[key] === "string" ? (o[key] as string) : null);

function parseSpecSchema(raw: unknown): CategorySpecField[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry): CategorySpecField[] => {
    if (!isObject(entry)) return [];
    const key = str(entry, "key")?.trim();
    if (!key) return [];
    const rawType = str(entry, "type");
    const type = rawType === "number" || rawType === "boolean" ? rawType : "text";
    const label = str(entry, "label")?.trim() || key.replace(/_/g, " ");
    return [{ key, label, type }];
  });
}

async function fetchCategoryGroups(): Promise<ApiCategoryGroup[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATEGORIES_TAG);
  const data = await api("/categories", { ip: null });
  if (!isObject(data) || !Array.isArray(data.data)) {
    throw new ApiError(502, "BAD_RESPONSE", "The API sent an unexpected category list.");
  }
  return data.data.flatMap((group): ApiCategoryGroup[] => {
    if (!isObject(group) || !Array.isArray(group.categories)) return [];
    const slug = str(group, "slug");
    const name = str(group, "name");
    if (!slug || !name) return [];
    const categories = group.categories.flatMap((cat): ApiCategory[] => {
      if (!isObject(cat)) return [];
      const id = str(cat, "id");
      const cSlug = str(cat, "slug");
      const cName = str(cat, "name");
      if (!id || !cSlug || !cName) return [];
      return [
        {
          id,
          slug: cSlug,
          name: cName,
          specSchema: parseSpecSchema(cat.specSchema),
          rulesNote: str(cat, "rulesNote"),
        },
      ];
    });
    return categories.length > 0 ? [{ slug, name, categories }] : [];
  });
}

export async function listCategoryGroups(): Promise<ApiCategoryGroup[]> {
  if (BUILD_WITHOUT_API) return [];
  return fetchCategoryGroups();
}
