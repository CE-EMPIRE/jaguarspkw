import assert from "node:assert/strict";
import { before, describe, it } from "node:test";

delete process.env.DATABASE_URL;
process.env.STAFF_PIN = "2468";
process.env.BETTER_AUTH_SECRET = "jaguar-spk-account-login-test-secret";

describe("personal account login (PGLite)", () => {
  before(async () => {
    const { claimFirstOwnerAccount, createStaffAccount } = await import("./staff.server.ts");
    await claimFirstOwnerAccount("Boss", "135790");
    await createStaffAccount("Diw", "8642", "staff");
  });

  it("lets the owner and staff log back in with their own PIN", async () => {
    const { loginStaffAccount } = await import("./staff.server.ts");
    assert.equal((await loginStaffAccount("boss", "135790")).role, "owner");
    assert.equal((await loginStaffAccount("Diw", "8642")).role, "staff");
  });

  it("rejects a wrong PIN, another account's PIN and an unknown name", async () => {
    const { loginStaffAccount } = await import("./staff.server.ts");
    await assert.rejects(loginStaffAccount("Boss", "000000"));
    await assert.rejects(loginStaffAccount("Diw", "135790"));
    await assert.rejects(loginStaffAccount("Nobody", "8642"));
  });

  it("rejects a deactivated account", async () => {
    const { getSql } = await import("./db.ts");
    const { loginStaffAccount } = await import("./staff.server.ts");
    const sql = await getSql();
    await sql`update staff_accounts set active = false where name = 'Diw'`;
    await assert.rejects(loginStaffAccount("Diw", "8642"));
  });
});

describe("personal account permissions (PGLite)", () => {
  it("never treats a staff account as the owner, even without OWNER_PIN", async () => {
    delete process.env.OWNER_PIN;
    const { assertOwner, assertStaff, createStaffAccount, loginStaffAccount } = await import("./staff.server.ts");
    await createStaffAccount("Fah", "7531", "staff");
    const { token } = await loginStaffAccount("Fah", "7531");
    assert.equal(await assertStaff(token), "staff");
    await assert.rejects(assertOwner(token), { code: "forbidden" });
    const boss = await loginStaffAccount("Boss", "135790");
    assert.equal(await assertOwner(boss.token), "owner");
  });

  it("still accepts the shared PIN of a single-PIN shop as the owner", async () => {
    const { assertOwner, loginStaff } = await import("./staff.server.ts");
    assert.equal(await assertOwner((await loginStaff("2468")).token), "owner");
  });

  it("stops a signed-in account as soon as it is demoted or deactivated", async () => {
    const { assertOwner, assertStaff, createStaffAccount, loginStaffAccount, updateStaffAccount } = await import(
      "./staff.server.ts"
    );
    const account = await createStaffAccount("Mint", "9753", "owner");
    const { token } = await loginStaffAccount("Mint", "9753");
    assert.equal(await assertOwner(token), "owner");
    await updateStaffAccount(account.id, { role: "staff" });
    await assert.rejects(assertOwner(token), { code: "forbidden" });
    await updateStaffAccount(account.id, { active: false });
    await assert.rejects(assertStaff(token), { code: "expired" });
  });

  it("locks one account after 15 failures even when every guess comes from a new address", async () => {
    const { getSql } = await import("./db.ts");
    const { isThrottled, recordFailure } = await import("./login-throttle.server.ts");
    const sql = await getSql();
    const keysFrom = (n: number) => [
      { key: `10.0.0.${n}`, max: 5 },
      { key: "staff:target", max: 15 },
    ];
    for (let n = 0; n < 15; n++) {
      assert.equal(await isThrottled(sql, keysFrom(n)), false);
      await recordFailure(sql, keysFrom(n));
    }
    assert.equal(await isThrottled(sql, keysFrom(99)), true);
  });
});

describe("webhooks without a configured secret", () => {
  it("rejects unsigned Messenger events and has no built-in verify token", async () => {
    delete process.env.FB_VERIFY_TOKEN;
    const { getMessengerConfig, verifyFbSignature } = await import("./messenger.server.ts");
    assert.equal(verifyFbSignature("{}", null, null), false);
    assert.equal((await getMessengerConfig()).verifyToken, null);
  });
});
