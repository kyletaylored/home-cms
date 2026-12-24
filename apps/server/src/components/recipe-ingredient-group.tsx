/** A collapsible list of a recipe's ingredients, such as "Need to buy" or "Probably have", with its count in the summary. */
export function RecipeIngredientGroup({
  title,
  items,
  defaultOpen = false,
}: {
  title: string;
  items: Array<{ id: string; name: string; quantity: string | null; optional: boolean | number | null }>;
  defaultOpen?: boolean;
}) {
  return (
    <details open={defaultOpen} className="rounded-md border p-3">
      <summary className="cursor-pointer text-sm font-medium pointer-coarse:py-3 kiosk:py-4.5">
        {title} ({items.length})
      </summary>
      <ul className="mt-2 space-y-1 text-sm">
        {items.map((i) => (
          <li key={i.id}>
            {i.name} {i.quantity ? `— ${i.quantity}` : ""} {i.optional ? "(optional)" : ""}
          </li>
        ))}
      </ul>
    </details>
  );
}
