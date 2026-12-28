import { app, type HttpRequest, type HttpResponseInit } from "@azure/functions";
import { BlobServiceClient } from "@azure/storage-blob";
import { isDeviceId, MAX_BODY_BYTES, readDevice } from "./device.ts";
import { createPush } from "./push.ts";
import { saveNewest, sendDue } from "./send.ts";
import { createStore } from "./store.ts";

/** Far more than the app needs. Keeps strangers from filling the storage. */
const MAX_DEVICES = 200;

const setting = (name: string): string => {
  const value = process.env[name];
  if (!value) throw new Error(`The setting ${name} is missing`);
  return value;
};

const push = createPush({ privateKey: setting("PUSH_PRIVATE_KEY"), contact: setting("PUSH_CONTACT") });
const store = createStore(BlobServiceClient.fromConnectionString(setting("AzureWebJobsStorage")).getContainerClient("devices"));

app.http("save", { route: "reminders/{device}", methods: ["PUT"], authLevel: "anonymous", handler: save });
app.http("remove", { route: "reminders/{device}", methods: ["DELETE"], authLevel: "anonymous", handler: remove });

/** Replaces the phone's list. */
async function save(request: HttpRequest): Promise<HttpResponseInit> {
  const id = request.params.device;
  if (!isDeviceId(id)) return { status: 400 };
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) return { status: 413 };
  const body = await request.text();
  if (body.length > MAX_BODY_BYTES) return { status: 413 };
  const device = readDevice(body, new Date());
  if (!device) return { status: 400 };
  const devices = await store.list();
  if (devices.length >= MAX_DEVICES && !devices.some((item) => item.id === id)) return { status: 503 };
  await saveNewest(store, id, device);
  return { status: 204 };
}

async function remove(request: HttpRequest): Promise<HttpResponseInit> {
  const id = request.params.device;
  if (!isDeviceId(id)) return { status: 400 };
  await store.remove(id);
  return { status: 204 };
}

app.timer("send", {
  schedule: "0 * * * * *",
  async handler(_timer, context) {
    // Never logs addresses or ids, only counts and what the notification services complain about.
    const report = (problem: string) => context.warn(problem);
    const { sent, failed, removed, problems } = await sendDue(
      store,
      (endpoint, message) => push(endpoint, message, report),
      new Date(),
    );
    if (sent + failed + removed > 0) context.log(`Sent ${sent}, failed ${failed}, removed ${removed}`);
    for (const problem of problems) context.error(problem instanceof Error ? problem.name : "Unknown problem");
  },
});
