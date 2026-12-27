// The text people copy into an assistant to connect it. No server imports: Client Components use this.

export function endpointUrl(origin: string): string {
  return `${origin}/api/mcp`;
}

/** The same line works in Terminal, PowerShell and Command Prompt. */
export function claudeCodeCommand(url: string, secret: string): string {
  return `claude mcp add --transport http --scope user home-cms "${url}" --header "Authorization: Bearer ${secret}"`;
}

/**
 * Claude Desktop only starts local programs from its settings file, so mcp-remote (which needs Node.js) passes messages
 * on. The header's value is in `env` because Claude Desktop on Windows breaks arguments that contain a space.
 */
export function claudeDesktopConfig(url: string, secret: string): string {
  const args = ["-y", "mcp-remote", url, "--header", "Authorization:${HOME_CMS_AUTH}"];
  if (url.startsWith("http://")) args.push("--allow-http");
  return JSON.stringify(
    { mcpServers: { "home-cms": { command: "npx", args, env: { HOME_CMS_AUTH: `Bearer ${secret}` } } } },
    null,
    2,
  );
}
