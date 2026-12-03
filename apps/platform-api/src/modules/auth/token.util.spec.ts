import { describe, expect, it } from "vitest";
import {
  createHs256Token,
  signZentraSessionToken,
  verifyHostAssertionToken,
  verifyZentraSessionToken,
} from "./token.util.js";

describe("auth token utilities", () => {
  const secret = "test-secret-with-at-least-32-characters";

  it("verifies a valid host assertion token and rejects expired or tampered tokens", () => {
    const now = 1_700_000_000;
    const token = createHs256Token(
      {
        hostUserId: "user_1",
        roles: ["sales_rep"],
        permissions: ["customer.read"],
        locale: "en",
        exp: now + 300,
      },
      secret,
    );

    const verified = verifyHostAssertionToken(token, secret, now);
    expect(verified.hostUserId).toBe("user_1");
    expect(verified.permissions).toEqual(["customer.read"]);

    // Tampered signature
    expect(() => verifyHostAssertionToken(`${token}tamper`, secret, now)).toThrow();

    // Expired
    expect(() => verifyHostAssertionToken(token, secret, now + 301)).toThrow();
  });

  it("signs and verifies a VerifiedHostContext session token", () => {
    const { sessionToken } = signZentraSessionToken(
      {
        tenantId: "11111111-1111-4111-8111-111111111111",
        applicationId: "22222222-2222-4222-8222-222222222222",
        environmentId: "33333333-3333-4333-8333-333333333333",
        hostUserId: "user_42",
        roles: ["manager"],
        permissions: ["leave.approve"],
        locale: "en",
      },
      secret,
      600,
    );

    const decoded = verifyZentraSessionToken(sessionToken, secret);
    expect(decoded.tenantId).toBe("11111111-1111-4111-8111-111111111111");
    expect(decoded.hostUserId).toBe("user_42");
  });
});
