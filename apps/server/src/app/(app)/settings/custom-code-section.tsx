"use client";

import { useState } from "react";
import { CUSTOM_CODE_MAX_LENGTH } from "@home-cms/shared";
import { SettingsSection } from "@/components/settings-section";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";

/** Settings > Custom code: HTML that loads on the web app's pages. */
export function CustomCodeSection({ initialCode, disabledOnServer }: { initialCode: string; disabledOnServer: boolean }) {
  const { toast } = useToast();
  const [code, setCode] = useState(initialCode);
  const [saving, setSaving] = useState(false);
  const tooLong = code.length > CUSTOM_CODE_MAX_LENGTH;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ custom_code: code }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      toast({ title: "Couldn't save the custom code", variant: "destructive" });
      return;
    }
    toast({
      title: code.trim() ? "Custom code saved" : "Custom code removed",
      description: "Reload a page to see the change.",
    });
  }

  return (
    <SettingsSection
      id="custom-code"
      title="Custom code"
      description="Add your own scripts and styles to the web app, such as a monitoring tool's snippet or a different font."
    >
      <Alert variant="warning" title="Only paste code you trust">
        It runs for everyone in the household, kitchen screens included, and can see and do whatever they can in the app
      </Alert>
      {disabledOnServer && (
        <Alert variant="info" title="Custom code is turned off">
          The server is set to ignore it with DISABLE_CUSTOM_CODE. What you save here is kept
        </Alert>
      )}
      <form onSubmit={save} className="space-y-3">
        <Field
          label="HTML for every page"
          helper="Use <script>, <style>, <link> and <meta> tags. It doesn't load on this page or the sign-in pages, so you can always come back here and remove it."
          error={tooLong ? `Use at most ${CUSTOM_CODE_MAX_LENGTH.toLocaleString("en-US")} characters` : undefined}
        >
          {(control) => (
            <Textarea
              {...control}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              rows={10}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              placeholder={"<style>\n  body { font-family: Georgia, serif; }\n</style>"}
              className="font-mono"
            />
          )}
        </Field>
        <Button type="submit" loading={saving} disabled={tooLong}>
          Save
        </Button>
      </form>
    </SettingsSection>
  );
}
