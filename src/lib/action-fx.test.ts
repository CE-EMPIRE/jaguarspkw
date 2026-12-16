import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { FX_META, fxForVoice } from "./action-fx.ts";

describe("action FX mapping", () => {
  it("maps transaction voices to branded FX", () => {
    assert.equal(fxForVoice("pos_sale"), "posCheckout");
    assert.equal(fxForVoice("pos_stamp_sale"), "vipStamp");
    assert.equal(fxForVoice("pos_vip_reward"), "freeReward");
    assert.equal(fxForVoice("shift_closed"), "shiftClose");
    assert.equal(fxForVoice("expense_saved"), "expense");
    assert.equal(fxForVoice("vault_deposit"), "vault");
    assert.equal(fxForVoice("boil_saved"), "boil");
    assert.equal(fxForVoice("record_saved"), "saved");
    assert.equal(fxForVoice("staff_welcome"), null);
  });

  it("every FX has a Thai label, hex color and icon", () => {
    for (const [k, m] of Object.entries(FX_META)) {
      assert.ok(m.label.length > 0, k);
      assert.match(m.color, /^#[0-9A-F]{6}$/i, k);
      assert.match(m.icon, /^\/assets\//, k);
    }
  });
});
