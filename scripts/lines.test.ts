import { expect, it } from "vitest";
import { splitLines } from "./lines.ts";

async function split(...chunks: string[]): Promise<string[]> {
  const lines: string[] = [];
  const stream = (async function* () {
    for (const chunk of chunks) yield Buffer.from(chunk);
  })();
  for await (const line of splitLines(stream)) lines.push(line.toString());
  return lines;
}

it("splits lines, wherever the chunks end", async () => {
  expect(await split("one\ntwo\n")).toEqual(["one", "two"]);
  expect(await split("o", "n", "e\ntw", "o\n", "three")).toEqual(["one", "two", "three"]);
  expect(await split("one", "\n", "\ntwo")).toEqual(["one", "", "two"]);
  expect(await split()).toEqual([]);
});
