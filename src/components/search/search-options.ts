import { categoryName } from "@/lib/catalogue";
import type { Item } from "@/lib/types";
import type { Suggestion } from "./hero-search";

/**
 * What the search bar lists: items to suggest and areas with their item counts. Shared by home and
 * /search, which pass in the listings they got from the data layer (src/lib/data/items.ts).
 */
export function searchOptions(items: Item[]) {
  // Popular items first, so suggestions and the hero open on something people rent a lot.
  const suggestions: Suggestion[] = items
    .toSorted((a, b) => Number(b.popular) - Number(a.popular))
    .map((item) => ({
      id: item.id,
      title: item.title,
      categoryName: categoryName(item.category),
      area: item.area,
      dayPrice: item.prices.oneDay,
      weekRate: item.prices.sevenPlus,
      popular: item.popular,
      photoUrl: item.photoUrl,
    }));
  const areas = [...new Set(items.map((item) => item.area))];
  const areaCounts = areas.map((name) => ({ name, count: items.filter((item) => item.area === name).length }));
  return { suggestions, areaCounts };
}
