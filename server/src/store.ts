import { RestError, type ContainerClient } from "@azure/storage-blob";
import type { Device } from "./device.ts";
import type { Store } from "./send.ts";

const isStatus = (problem: unknown, ...statuses: number[]): boolean =>
  problem instanceof RestError && statuses.includes(problem.statusCode ?? 0);

/** One file per phone. The time of its next reminder is in the metadata, so most minutes only need the list of files. */
export function createStore(container: ContainerClient): Store {
  return {
    async list() {
      const devices = [];
      for await (const { name, metadata, properties } of container.listBlobsFlat({ includeMetadata: true })) {
        devices.push({ id: name, next: metadata?.next ? Number(metadata.next) : null, changedAt: properties.lastModified });
      }
      return devices;
    },
    async read(id) {
      try {
        const response = await container.getBlobClient(id).download();
        const text = await new Response(response.readableStreamBody as unknown as BodyInit).text();
        return { device: JSON.parse(text) as Device, version: response.etag! };
      } catch (problem) {
        if (isStatus(problem, 404)) return null;
        throw problem;
      }
    },
    async write(id, device, version) {
      const body = JSON.stringify(device);
      const next = device.reminders[0]?.[0];
      try {
        await container.getBlockBlobClient(id).upload(body, Buffer.byteLength(body), {
          metadata: next === undefined ? {} : { next: String(next) },
          conditions: version === null ? { ifNoneMatch: "*" } : { ifMatch: version },
        });
        return true;
      } catch (problem) {
        if (isStatus(problem, 404, 409, 412)) return false;
        throw problem;
      }
    },
    async remove(id) {
      await container.getBlobClient(id).deleteIfExists();
    },
  };
}
