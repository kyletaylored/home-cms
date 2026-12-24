import { writeFileSync } from "node:fs";
import { relative } from "node:path";
import { generateArtifacts } from "./artifacts";

const { files } = await generateArtifacts();

for (const { path, content } of files) {
  writeFileSync(path, content);
  console.log(`Wrote ${relative(process.cwd(), path)}`);
}
