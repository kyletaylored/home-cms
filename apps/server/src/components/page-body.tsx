import { cn } from "@/lib/utils";

/**
 * The width of an app page. Pages fill the screen; the caps only stop lines and forms from stretching absurdly.
 *  - wide: boards, grids and tables
 *  - reading: a recipe, a single list of rows
 *  - form: mostly fields
 */
const WIDTH = { wide: "max-w-[110rem]", reading: "max-w-7xl", form: "max-w-4xl" } as const;

export function PageBody({
  width = "wide",
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { width?: keyof typeof WIDTH }) {
  return <div className={cn("mx-auto w-full space-y-6", WIDTH[width], className)} {...props} />;
}
