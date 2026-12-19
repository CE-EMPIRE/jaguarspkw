import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_TELEGRAM_NOTIFY_MATRIX,
  TELEGRAM_NOTIFY_SWITCHES,
  buildTelegramDeepLink,
  isValidTelegramBotToken,
  maskBotTokenPreview,
  normalizeTelegramNotifyMatrix,
  parseTelegramNotifyMatrixJson,
} from "./telegram-config.ts";

describe("telegram-config", () => {
  it("enables all 7 real-time 2-way sync switches by default", () => {
    assert.equal(TELEGRAM_NOTIFY_SWITCHES.length, 7);
    for (const sw of TELEGRAM_NOTIFY_SWITCHES) {
      assert.equal(DEFAULT_TELEGRAM_NOTIFY_MATRIX[sw.key], true);
    }
  });

  it("normalizes partial and corrupted notify matrix JSON safely", () => {
    const fallback = parseTelegramNotifyMatrixJson("{broken");
    assert.deepEqual(fallback, DEFAULT_TELEGRAM_NOTIFY_MATRIX);

    const custom = normalizeTelegramNotifyMatrix({
      notifyPosSale: false,
      notifyVipRedeem: false,
      notifyNewOrder: "invalid",
    });
    assert.equal(custom.notifyPosSale, false);
    assert.equal(custom.notifyVipRedeem, false);
    assert.equal(custom.notifyNewOrder, true);
    assert.equal(custom.notifyExpense, true);
  });

  it("validates BotFather token syntax and masks secrets safely", () => {
    const sample = "7123456789:AAH1234567890abcdefghijklmnop_QRST";
    assert.equal(isValidTelegramBotToken(sample), true);
    assert.equal(isValidTelegramBotToken("bad-token"), false);
    assert.equal(isValidTelegramBotToken(""), false);

    const masked = maskBotTokenPreview(sample);
    assert.equal(masked, "7123456789:••••••••QRST");
    assert.ok(!masked?.includes("AAH1234567890"));
    assert.equal(maskBotTokenPreview(null), null);
  });

  it("builds sanitized Telegram deep-links for 1-tap staff QR pairing", () => {
    assert.equal(
      buildTelegramDeepLink("@JaguarSpkBot", "connect"),
      "https://t.me/JaguarSpkBot?start=connect",
    );
    assert.equal(
      buildTelegramDeepLink("JaguarSpkBot", ""),
      "https://t.me/JaguarSpkBot",
    );
    assert.equal(buildTelegramDeepLink(""), null);
    assert.equal(buildTelegramDeepLink("bad space name"), null);
  });
});
