/**
 * The picture to show for an item: its cover photo from the API, else the demo illustration in
 * /public/items named after its slug. Server and client components both use it.
 */
export function itemPhoto(item: { id: string; photoUrl?: string | null }) {
  return item.photoUrl || `/items/${item.id}.svg`;
}
