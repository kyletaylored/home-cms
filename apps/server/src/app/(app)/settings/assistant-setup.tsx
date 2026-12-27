"use client";

import { useEffect, useRef } from "react";
import { Copy } from "lucide-react";
import type { CreateMcpConnectionResponse } from "@home-cms/shared";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { claudeCodeCommand, claudeDesktopConfig, endpointUrl } from "@/lib/mcp/connect-steps";

/** How to connect the assistant. The secret is only ever here, right after the connection was made. */
export function AssistantSetup({
  created,
  origin,
  onDone,
}: {
  created: CreateMcpConnectionResponse;
  origin: string;
  onDone: () => void;
}) {
  const { connection, secret } = created;
  const onlyHere = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);
  const url = endpointUrl(origin);

  // The dialog that made it closes and the page may be scrolled past this, so bring people here.
  const heading = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "center" });
    }, 0); // after the dialog has given focus back
    return () => clearTimeout(timer);
  }, [connection.id]);

  return (
    <div className="space-y-4 rounded-lg border bg-secondary/50 p-4 text-sm" data-testid="assistant-setup">
      <div className="space-y-1">
        <p
          ref={heading}
          tabIndex={-1}
          className="rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          Connect {connection.name}
        </p>
        <p className="text-muted-foreground">
          Do this now: the secret is only shown once. Whoever has it can use this connection, so treat it like a password.
        </p>
      </div>
      {onlyHere && (
        <Alert variant="warning" title="This address only works on this computer">
          For an assistant on another computer, open Settings at your server&apos;s own address, such as
          http://192.168.1.50:4663, and connect it there
        </Alert>
      )}
      <Tabs defaultValue="claude-code">
        <TabsList className="max-w-full justify-start overflow-x-auto">
          <TabsTrigger value="claude-code">Claude Code</TabsTrigger>
          <TabsTrigger value="claude-desktop">Claude Desktop</TabsTrigger>
          <TabsTrigger value="other">Another app</TabsTrigger>
        </TabsList>
        <TabsContent value="claude-code" className="space-y-3">
          <p>Run this in a terminal on Windows, macOS or Linux</p>
          <CopyBlock label="Command" text={claudeCodeCommand(url, secret)} />
          <p className="text-muted-foreground">Then start Claude Code and enter /mcp to see that it is connected</p>
        </TabsContent>
        <TabsContent value="claude-desktop" className="space-y-3">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Install{" "}
              <a href="https://nodejs.org/" target="_blank" rel="noreferrer" className="underline underline-offset-4">
                Node.js
              </a>{" "}
              if that computer doesn&apos;t have it
            </li>
            <li>
              In Claude Desktop, open Settings, then Developer, then Edit Config. On Windows the file is{" "}
              <span className="break-all">%APPDATA%\Claude\claude_desktop_config.json</span>, on macOS{" "}
              <span className="break-all">~/Library/Application Support/Claude/claude_desktop_config.json</span>
            </li>
            <li>Put this in it. If the file already has mcpServers, add only the home-cms part to them</li>
          </ol>
          <CopyBlock label="Configuration" text={claudeDesktopConfig(url, secret)} />
          <p className="text-muted-foreground">Then quit Claude Desktop completely and open it again</p>
        </TabsContent>
        <TabsContent value="other" className="space-y-3">
          <p>
            In an app that supports remote MCP servers over HTTP, add this address and header. The app must run on your home
            network
          </p>
          <CopyBlock label="Address" text={url} />
          <CopyBlock label="Header" text={`Authorization: Bearer ${secret}`} />
        </TabsContent>
      </Tabs>
      <Button type="button" variant="outline" onClick={onDone}>
        I&apos;ve saved it
      </Button>
    </div>
  );
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  const { toast } = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(text); // only exists on https:// and localhost
      toast({ title: `${label} copied` });
    } catch {
      toast({ title: `Couldn't copy it. Select the text and copy it yourself`, variant: "destructive" });
    }
  }
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <pre
        role="group"
        tabIndex={0}
        aria-label={label}
        className="min-w-0 flex-1 select-all whitespace-pre-wrap break-all rounded-md border bg-background p-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        {text}
      </pre>
      <Button type="button" variant="outline" onClick={() => void copy()} aria-label={`Copy ${label.toLowerCase()}`}>
        <Copy className="h-4 w-4" />
        Copy
      </Button>
    </div>
  );
}
