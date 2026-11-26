// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import openapiTS, { astToString, COMMENT_HEADER } from "openapi-typescript";
import { describe, expect, it } from "vitest";

const here = fileURLToPath(new URL(".", import.meta.url));

describe("the generated API types", () => {
  it("match openapi.json, so npm run api:types has been run", async () => {
    const schema = pathToFileURL(`${here}openapi.json`);
    const generated = COMMENT_HEADER + astToString(await openapiTS(schema, { silent: true }));
    const committed = readFileSync(`${here}schema.d.ts`, "utf8");
    expect(committed.replace(/\r\n/g, "\n")).toBe(generated.replace(/\r\n/g, "\n"));
  });
});
