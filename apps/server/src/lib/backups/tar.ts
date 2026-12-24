import { createReadStream, createWriteStream, fsyncSync, mkdirSync, openSync, closeSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, normalize, relative, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";

const BLOCK_SIZE = 512;
const NAME_MAX = 100;
const PREFIX_MAX = 155;
const USTAR_MAGIC = "ustar\0";
const USTAR_VERSION = "00";

export type TarEntryInput = {
  /** POSIX forward-slash relative path inside the archive (e.g. "home-cms.db", "uploads/recipes/a.png"). */
  name: string;
  mode?: number;
  mtime?: Date;
} & (
  | { kind: "buffer"; data: Buffer }
  | { kind: "file"; sourcePath: string; size: number }
);

function normalizeTarPath(raw: string): string {
  const posix = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!posix || posix.includes("\0") || posix.split("/").some((part) => part === "..")) {
    throw new Error(`Invalid archive entry path: ${raw}`);
  }
  return posix;
}

function splitUstarName(posixPath: string): { name: string; prefix: string } {
  const pathBytes = Buffer.byteLength(posixPath, "utf8");
  if (pathBytes <= NAME_MAX) {
    return { name: posixPath, prefix: "" };
  }

  // Split on a `/` boundary so prefix <= 155 bytes and name <= 100 bytes.
  let splitIdx = posixPath.lastIndexOf("/");
  while (splitIdx > 0) {
    const prefix = posixPath.slice(0, splitIdx);
    const name = posixPath.slice(splitIdx + 1);
    if (
      Buffer.byteLength(prefix, "utf8") <= PREFIX_MAX &&
      Buffer.byteLength(name, "utf8") <= NAME_MAX
    ) {
      return { name, prefix };
    }
    splitIdx = posixPath.lastIndexOf("/", splitIdx - 1);
  }

  throw new Error(`Archive entry path exceeds POSIX ustar limits: ${posixPath}`);
}

function writeOctal(header: Buffer, offset: number, length: number, value: number): void {
  const max = Math.pow(8, length - 1) - 1;
  if (!Number.isFinite(value) || value < 0 || value > max) {
    throw new Error(`Tar header field out of range: ${value}`);
  }
  const str = Math.floor(value).toString(8).padStart(length - 1, "0");
  header.write(str, offset, length - 1, "ascii");
  header[offset + length - 1] = 0;
}

function buildHeader(rawName: string, size: number, mode: number, mtime: Date): Buffer {
  const posixPath = normalizeTarPath(rawName);
  const { name, prefix } = splitUstarName(posixPath);
  const header = Buffer.alloc(BLOCK_SIZE, 0);

  header.write(name, 0, NAME_MAX, "utf8");
  writeOctal(header, 100, 8, mode & 0o7777);
  writeOctal(header, 108, 8, 0); // uid
  writeOctal(header, 116, 8, 0); // gid
  writeOctal(header, 124, 12, size);
  writeOctal(header, 136, 12, Math.floor(mtime.getTime() / 1000));

  // Checksum field is filled with spaces during computation.
  header.fill(0x20, 148, 156);
  header[156] = "0".charCodeAt(0); // regular file
  header.write(USTAR_MAGIC, 257, 6, "ascii");
  header.write(USTAR_VERSION, 263, 2, "ascii");
  if (prefix) {
    header.write(prefix, 345, PREFIX_MAX, "utf8");
  }

  let checksum = 0;
  for (let i = 0; i < BLOCK_SIZE; i++) {
    checksum += header[i];
  }
  // Standard ustar checksum format: 6 octal digits, NUL, space.
  const checksumStr = checksum.toString(8).padStart(6, "0");
  header.write(checksumStr, 148, 6, "ascii");
  header[154] = 0;
  header[155] = 0x20;

  return header;
}

async function writeChunk(stream: NodeJS.WritableStream, chunk: Buffer): Promise<void> {
  if (chunk.length === 0) return;
  const writable = stream as NodeJS.WritableStream & { destroyed?: boolean; writableEnded?: boolean };
  if (writable.destroyed || writable.writableEnded) {
    throw new Error("Archive output stream closed before writing completed");
  }
  if (!stream.write(chunk)) {
    if (writable.destroyed || writable.writableEnded) {
      throw new Error("Archive output stream closed before writing completed");
    }
    await new Promise<void>((res, rej) => {
      const cleanup = () => {
        stream.off("drain", onDrain);
        stream.off("error", onError);
        stream.off("close", onClose);
      };
      const onDrain = () => {
        cleanup();
        res();
      };
      const onError = (err: Error) => {
        cleanup();
        rej(err);
      };
      const onClose = () => {
        cleanup();
        rej(new Error("Archive output stream closed before drain"));
      };
      stream.once("drain", onDrain);
      stream.once("error", onError);
      stream.once("close", onClose);
    });
  }
}

/**
 * Streams a POSIX ustar `.tar.gz` archive to `outputPath` with zero external
 * dependencies, flushing the finished file to disk before resolving.
 */
export async function writeTarGzArchive(
  outputPath: string,
  entries: readonly TarEntryInput[],
): Promise<void> {
  const gzip = createGzip({ level: 6 });
  const fileStream = createWriteStream(outputPath, { flags: "w", mode: 0o600 });
  const pipePromise = pipeline(gzip, fileStream);

  try {
    for (const entry of entries) {
      const size = entry.kind === "buffer" ? entry.data.length : entry.size;
      const mode = entry.mode ?? 0o644;
      const mtime = entry.mtime ?? new Date();

      await writeChunk(gzip, buildHeader(entry.name, size, mode, mtime));

      let written = 0;
      if (entry.kind === "buffer") {
        await writeChunk(gzip, entry.data);
        written = entry.data.length;
      } else {
        const rs = createReadStream(entry.sourcePath);
        for await (const rawChunk of rs) {
          const chunk = Buffer.isBuffer(rawChunk) ? rawChunk : Buffer.from(rawChunk);
          written += chunk.length;
          if (written > size) {
            rs.destroy();
            throw new Error(`File grew while archiving: ${entry.name}`);
          }
          await writeChunk(gzip, chunk);
        }
        if (written !== size) {
          throw new Error(`File size changed while archiving: ${entry.name}`);
        }
      }

      const remainder = written % BLOCK_SIZE;
      if (remainder !== 0) {
        await writeChunk(gzip, Buffer.alloc(BLOCK_SIZE - remainder, 0));
      }
    }

    // Two 512-byte zero blocks mark end-of-archive.
    await writeChunk(gzip, Buffer.alloc(BLOCK_SIZE * 2, 0));
    gzip.end();
    await pipePromise;

    const fd = openSync(outputPath, "r+");
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    gzip.destroy();
    fileStream.destroy();
    await pipePromise.catch(() => {});
    throw error;
  }
}

export interface ParsedTarEntry {
  name: string;
  size: number;
  typeflag: string;
  data: Buffer;
}

function readCString(buf: Buffer, offset: number, length: number): string {
  const slice = buf.subarray(offset, offset + length);
  const nullIdx = slice.indexOf(0);
  return slice.subarray(0, nullIdx === -1 ? length : nullIdx).toString("utf8");
}

function readOctal(buf: Buffer, offset: number, length: number): number {
  const raw = readCString(buf, offset, length).trim();
  if (!raw) return 0;
  if (!/^[0-7]+$/.test(raw)) {
    throw new Error(`Invalid octal value in tar header: "${raw}"`);
  }
  return parseInt(raw, 8);
}

function verifyHeaderChecksum(header: Buffer): boolean {
  const expected = readOctal(header, 148, 8);
  let actual = 0;
  for (let i = 0; i < BLOCK_SIZE; i++) {
    actual += i >= 148 && i < 156 ? 0x20 : header[i];
  }
  return expected === actual;
}

/**
 * Reads and verifies all entries from a gzipped POSIX ustar archive.
 * Used for archive verification and the restore integration test.
 */
export async function readTarGzArchive(archivePath: string): Promise<ParsedTarEntry[]> {
  const chunks: Buffer[] = [];
  const gunzip = createGunzip();
  const rs = createReadStream(archivePath);
  const pipePromise = pipeline(rs, gunzip);
  gunzip.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
  await pipePromise;

  const tar = Buffer.concat(chunks);
  if (tar.length % BLOCK_SIZE !== 0) {
    throw new Error("Archive is truncated (not aligned to 512-byte blocks)");
  }

  const entries: ParsedTarEntry[] = [];
  let offset = 0;
  while (offset + BLOCK_SIZE <= tar.length) {
    const header = tar.subarray(offset, offset + BLOCK_SIZE);
    offset += BLOCK_SIZE;

    if (header.every((b) => b === 0)) {
      break;
    }

    if (!verifyHeaderChecksum(header)) {
      throw new Error(`Tar header checksum mismatch at offset ${offset - BLOCK_SIZE}`);
    }

    const namePart = readCString(header, 0, NAME_MAX);
    const prefixPart = readCString(header, 345, PREFIX_MAX);
    const rawName = prefixPart ? `${prefixPart}/${namePart}` : namePart;
    const size = readOctal(header, 124, 12);
    const typeflag = String.fromCharCode(header[156] || 0x30);

    if (offset + size > tar.length) {
      throw new Error(`Archive entry "${rawName}" is truncated`);
    }

    const data = Buffer.from(tar.subarray(offset, offset + size));
    offset += size;
    const remainder = size % BLOCK_SIZE;
    if (remainder !== 0) {
      offset += BLOCK_SIZE - remainder;
    }

    entries.push({ name: rawName, size, typeflag, data });
  }

  return entries;
}

/**
 * Extracts a `.tar.gz` archive into `targetDir`, rejecting any absolute paths,
 * drive prefixes, or `..` traversal attempts.
 */
export async function extractTarGzArchive(
  archivePath: string,
  targetDir: string,
): Promise<string[]> {
  const root = resolve(targetDir);
  mkdirSync(root, { recursive: true });
  const entries = await readTarGzArchive(archivePath);
  const extracted: string[] = [];

  for (const entry of entries) {
    if (entry.typeflag !== "0" && entry.typeflag !== "\0") continue;

    const cleanName = entry.name.replace(/\\/g, "/");
    if (
      !cleanName ||
      cleanName.includes("\0") ||
      cleanName.startsWith("/") ||
      isAbsolute(cleanName) ||
      /^[A-Za-z]:/.test(cleanName) ||
      cleanName.split("/").some((part) => part === "..")
    ) {
      throw new Error(`Refusing to extract unsafe archive path: ${entry.name}`);
    }

    const dest = resolve(root, normalize(cleanName));
    const rel = relative(root, dest);
    if (!rel || rel.startsWith("..") || rel.includes(`..${sep}`) || isAbsolute(rel)) {
      throw new Error(`Refusing to extract path outside target directory: ${entry.name}`);
    }

    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, entry.data);
    extracted.push(cleanName);
  }

  return extracted;
}
