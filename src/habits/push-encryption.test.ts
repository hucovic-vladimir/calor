import { describe, expect, it } from "vitest";
import { createFakePhone } from "./fake-phone.ts";
import { encryptPush, fromBase64Url, toBase64Url } from "./push-encryption.ts";

describe("encryptPush", () => {
  it("gives exactly the example from RFC 8291", async () => {
    const senderPublic = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
    const point = fromBase64Url(senderPublic);
    const curve = { name: "ECDH", namedCurve: "P-256" };
    const publicKey = await crypto.subtle.importKey("raw", point, curve, true, []);
    const jwk = {
      kty: "EC",
      crv: "P-256",
      x: toBase64Url(point.slice(1, 33)),
      y: toBase64Url(point.slice(33)),
      d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
    };
    const privateKey = await crypto.subtle.importKey("jwk", jwk, curve, false, ["deriveBits"]);
    const phone = {
      p256dh: fromBase64Url("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4"),
      auth: fromBase64Url("BTBZMqHH6r4Tts7J_aSIgg"),
    };
    const salt = fromBase64Url("DGv6ra1nlYgDCS1FRnbzlw");
    const message = await encryptPush("When I grow up, I want to be a watermelon", phone, salt, { publicKey, privateKey });
    expect(toBase64Url(message)).toBe(
        "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6Tlz" +
        "AC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    );
  });

  it("can be read by the phone, and is different every time", async () => {
    const phone = await createFakePhone();
    const text = "Číst 20 stránek, by 21:30 📚";
    const [first, second] = [await encryptPush(text, phone.keys), await encryptPush(text, phone.keys)];
    expect(await phone.read(first)).toBe(text);
    expect(await phone.read(second)).toBe(text);
    expect(toBase64Url(first)).not.toBe(toBase64Url(second));
    const other = await createFakePhone();
    await expect(other.read(first)).rejects.toThrow();
  });
});
