declare module "virtual:component-docs" {
  export interface PropDoc {
    name: string;
    type: string;
    required: boolean;
    default?: string;
    note: string;
  }
  export interface ComponentDoc {
    /** The example, with the imports it needs. */
    code: string;
    /** Only the exports that have props of their own. */
    props: { of: string; props: PropDoc[] }[];
    /** Also takes the props of the HTML element or Radix part underneath. */
    inherits: boolean;
    /** Takes a className, which has no row of its own. */
    className: boolean;
  }
  const docs: Record<string, ComponentDoc>;
  export default docs;
}
