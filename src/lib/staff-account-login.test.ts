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
