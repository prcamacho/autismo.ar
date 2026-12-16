import { test } from "node:test";
import assert from "node:assert/strict";
import {
  listingActions,
  matchesRemovalReceipt,
} from "../src/features/exchanges/listing-management";

test("only published and paused listings offer changes to their visibility", () => {
  for (const status of ["pending", "rejected", "closed"] as const)
    assert.deepEqual(listingActions(status), []);
  assert.deepEqual(listingActions("published"), ["renew", "paused", "closed"]);
  assert.deepEqual(listingActions("paused"), ["renew", "closed"]);
});

test("confirming a listing removal requires a matching receipt in this browser", () => {
  const receipt = "37000000-0000-4000-8000-000000000001";
  const previous = "37000000-0000-4000-8000-000000000002";
  assert.equal(matchesRemovalReceipt(receipt, receipt), true);
  assert.equal(matchesRemovalReceipt(undefined, undefined), false);
  assert.equal(matchesRemovalReceipt(receipt, undefined), false);
  assert.equal(matchesRemovalReceipt(undefined, receipt), false);
  assert.equal(matchesRemovalReceipt(previous, receipt), false);
  assert.equal(matchesRemovalReceipt([receipt, previous], receipt), false);
  assert.equal(matchesRemovalReceipt("true", "true"), false);
});
