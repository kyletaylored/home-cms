"use client";

import { useState } from "react";
import { DEFAULT_MEMBER_COLOR } from "@home-cms/shared";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ColorPicker } from "@/components/ui/color-picker";
import { Specimen } from "./specimen";

export function FormSpecimens() {
  const [color, setColor] = useState<string>(DEFAULT_MEMBER_COLOR);
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Specimen label="Input" source="components/ui/input.tsx" rule="Always paired with a visible label; the hairline border is the input token.">
        <div className="space-y-2">
          <Label htmlFor="sg-name">Recipe name</Label>
          <Input id="sg-name" defaultValue="Honey Garlic Chicken Bowls" />
        </div>
      </Specimen>
      <Specimen label="Textarea" isNew source="components/ui/textarea.tsx" rule="Same fill, border and focus ring as Input, for notes of a sentence or more. Wrap it in Field for the label, helper and counter.">
        <div className="space-y-2">
          <Label htmlFor="sg-note">Note</Label>
          <Textarea id="sg-note" defaultValue="Kid 2 likes the sauce on the side" />
        </div>
      </Specimen>
      <Specimen label="Select" source="components/ui/select.tsx" rule="For a short, fixed list. Longer lists get a search field instead.">
        <div className="space-y-2">
          <Label htmlFor="sg-who">Assigned to</Label>
          <Select defaultValue="kid1">
            <SelectTrigger id="sg-who">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="parent">Parent</SelectItem>
              <SelectItem value="kid1">Kid 1</SelectItem>
              <SelectItem value="kid2">Kid 2</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Specimen>
      <Specimen label="Checkbox and Switch" source="components/ui/checkbox.tsx, switch.tsx" rule="Checkbox picks items from a list; a switch applies a setting immediately.">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Checkbox id="sg-cb" defaultChecked />
            <Label htmlFor="sg-cb">Kid friendly</Label>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="sg-cb-mixed" checked="indeterminate" />
            <Label htmlFor="sg-cb-mixed">Select all (some chosen)</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="sg-sw" defaultChecked />
            <Label htmlFor="sg-sw">Show weekends</Label>
          </div>
        </div>
      </Specimen>
      <Specimen label="Slider and Progress" source="components/ui/slider.tsx, progress.tsx" rule="Slider sets a value; progress only reports one, never both on the same number.">
        <div className="space-y-4">
          <Slider defaultValue={[3]} min={1} max={5} step={1} aria-label="Complexity" />
          <Progress value={60} aria-label="Chores done" />
        </div>
      </Specimen>
      <Specimen label="Tabs" source="components/ui/tabs.tsx" rule="Switch between views of the same thing, such as week and month. Not for navigation." className="md:col-span-2">
        <Tabs defaultValue="week">
          <TabsList>
            <TabsTrigger value="week">Week</TabsTrigger>
            <TabsTrigger value="month">Month</TabsTrigger>
          </TabsList>
          <TabsContent value="week" className="text-sm text-muted-foreground">
            Seven days, one column each.
          </TabsContent>
          <TabsContent value="month" className="text-sm text-muted-foreground">
            The whole month at a glance.
          </TabsContent>
        </Tabs>
      </Specimen>
      <Specimen label="ColorPicker" source="components/ui/color-picker.tsx" rule="Offers only MEMBER_COLORS, so a person always gets a legible colour." className="md:col-span-2">
        <ColorPicker value={color} onChange={setColor} />
      </Specimen>
    </div>
  );
}
