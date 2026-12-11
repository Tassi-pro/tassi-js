import { describe, expect, it } from "vitest";

import { TassiInvalidParametersError, TassiSignatureVerificationError } from "../src/errors";
import { Webhook } from "../src/webhook";

// Same test vector as the PHP library: signature computed independently with openssl.
const SECRET = "whsec_5b0d6c0f2a7e4e1c9d8b3a2f6e7c1d0a9b8c7d6e5f4a3b2c";
const NOW = 1762871525;
const PAYLOAD =
  '{"id":4812,"type":"package.delivered","created_at":"2026-11-11T14:32:05Z","data":{"object":{"object":"package","id":22,"status":"delivered","updated_at":"2026-11-11T14:32:04.000Z"}}}';
const header = (secret = SECRET, t = NOW) => Webhook.signatureHeader(PAYLOAD, t, secret);

// Test vector published at https://docs.tassi.pro/fr/webhooks/signatures ("Test your verification").
const DOCS_TIMESTAMP = 1794407525;
const DOCS_BODY =
  '{"id":4812,"type":"package.delivered","created_at":"2026-11-11T14:32:05Z","data":{"object":{"object":"package","id":22,"tracking_number":"TRK_0D71B5A9E0AAD29F","status":"delivered","previous_status":"out_for_delivery"}}}';
const DOCS_HEADER = `t=${DOCS_TIMESTAMP},v1=689412a880a8aaacdc601e0ee77bdb8cbc3500c6491489d6c085dc9a86c90b2c`;

describe("example from the Tassi documentation", () => {
  it("accepts the published example", () => {
    expect(() => Webhook.verify(DOCS_BODY, DOCS_HEADER, SECRET, { now: DOCS_TIMESTAMP })).not.toThrow();
  });

  it("rejects the same body modified by a single character", () => {
    const tampered = DOCS_BODY.replace('"id":22', '"id":23');
    expect(() => Webhook.verify(tampered, DOCS_HEADER, SECRET, { now: DOCS_TIMESTAMP })).toThrow(
      TassiSignatureVerificationError,
    );
  });
});

describe("webhooks", () => {
  it("computes the same signature as openssl (and the PHP lib)", () => {
    expect(Webhook.sign(PAYLOAD, NOW, SECRET)).toBe("87265452db7b1de5e4f0610ebe5566ecd017ea4e596a824f3b1c79f29f1e41ef");
  });

  it("accepts a valid webhook", () => {
    const event = Webhook.constructEvent(PAYLOAD, header(), SECRET, { now: NOW + 10 });

    expect(event.id).toBe(4812);
    expect(event.type).toBe("package.delivered");
  });

  it("tolerates spaces and uppercase", () => {
    const sig = Webhook.sign(PAYLOAD, NOW, SECRET).toUpperCase();

    expect(() => Webhook.verify(PAYLOAD, `t=${NOW}, v1=${sig}`, SECRET, { now: NOW })).not.toThrow();
  });

  it("rejects a wrong secret", () => {
    expect(() => Webhook.verify(PAYLOAD, header(), "whsec_other", { now: NOW })).toThrow(
      TassiSignatureVerificationError,
    );
  });

  it("rejects a re-encoded body", () => {
    const reencoded = JSON.stringify(JSON.parse(PAYLOAD), null, 2);

    expect(() => Webhook.verify(reencoded, header(), SECRET, { now: NOW })).toThrow(TassiSignatureVerificationError);
  });

  it("rejects a webhook that is too old", () => {
    expect(() => Webhook.verify(PAYLOAD, header(), SECRET, { now: NOW + 301 })).toThrow(/Timestamp/);
  });

  it("accepts the old and the new secret during a rotation", () => {
    expect(() => Webhook.verify(PAYLOAD, header("whsec_new"), [SECRET, "whsec_new"], { now: NOW })).not.toThrow();
  });

  it.each([[""], [[]], [[""]], [undefined], [null]])(
    "rejects the missing secret %j as a configuration error",
    (secret) => {
      const call = () => Webhook.verify(PAYLOAD, header(), secret as never, { now: NOW });

      expect(call).toThrow(TassiInvalidParametersError);
      expect(call).not.toThrow(TassiSignatureVerificationError);
    },
  );

  it("exposes the default tolerance", () => {
    expect(Webhook.DEFAULT_TOLERANCE).toBe(300);
    expect(() => Webhook.verify(PAYLOAD, header(), SECRET, { now: NOW + 300 })).not.toThrow();
  });

  it.each([null, "", "t=1762871525", "v1=abc", "t=abc,v1=abc"])("rejects the malformed header %s", (bad) => {
    expect(() => Webhook.verify(PAYLOAD, bad, SECRET, { now: NOW })).toThrow(TassiSignatureVerificationError);
  });
});
