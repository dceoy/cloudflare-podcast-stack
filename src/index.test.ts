import assert from "node:assert/strict";
import { it } from "node:test";

import { handleRequest } from "./index.ts";

const notImplementedStatus = 501;

it("returns a work-in-progress response", async () => {
  const response = handleRequest();

  assert.equal(response.status, notImplementedStatus);
  assert.equal(await response.text(), "work in progress");
});
