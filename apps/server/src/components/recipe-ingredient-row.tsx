import { Input } from "@/components/ui/input";

/** One ingredient on the recipe form: its name, a quantity and which component it belongs to. Controlled by the form. */
export function RecipeIngredientRow({
  name,
  quantity,
  componentIndex,
  componentOptions,
  onQuantityChange,
  onComponentChange,
}: {
  name: string;
  quantity: string;
  componentIndex: number | null;
  componentOptions: string[];
  onQuantityChange: (quantity: string) => void;
  onComponentChange: (index: number | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="min-w-24 flex-1">{name}</span>
      <Input
        placeholder="Quantity"
        aria-label={`Quantity of ${name}`}
        value={quantity}
        onChange={(e) => onQuantityChange(e.target.value)}
        className="w-32"
      />
      <select
        aria-label={`Component for ${name}`}
        value={componentIndex ?? ""}
        onChange={(e) => onComponentChange(e.target.value === "" ? null : Number(e.target.value))}
        className="h-9 rounded-md border border-input bg-secondary px-2 text-sm"
      >
        <option value="">No component</option>
        {componentOptions.map((label, i) => (
          <option key={i} value={i}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
