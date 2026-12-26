// The command that prints one random 64-character key, for each kind of computer.
export const OPENSSL = "openssl rand -hex 32";
/** Works in the PowerShell 5.1 that ships with Windows, which has no openssl. */
export const POWERSHELL =
  "$b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); -join ($b | ForEach-Object { $_.ToString('x2') })";
