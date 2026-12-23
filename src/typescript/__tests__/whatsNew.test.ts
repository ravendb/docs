import { test } from "node:test";
import assert from "node:assert/strict";

import { getWhatsNewSection } from "../whatsNew";

test("each What's New list, entry and list page 2 finds its own section", () => {
    assert.equal(getWhatsNewSection("/cloud/whats-new").path, "/cloud/whats-new");
    assert.equal(getWhatsNewSection("/cloud/whats-new/october-2026").path, "/cloud/whats-new");
    assert.equal(getWhatsNewSection("/quill/whats-new").path, "/quill/whats-new");
    assert.equal(getWhatsNewSection("/quill/whats-new/quill-7.2.12").path, "/quill/whats-new");
    assert.equal(getWhatsNewSection("/quill/whats-new/page/2").path, "/quill/whats-new");
});

test("the Quill section has its own tagline", () => {
    assert.match(getWhatsNewSection("/quill/whats-new").tagline, /Quill release/);
    assert.match(getWhatsNewSection("/cloud/whats-new").tagline, /RavenDB Cloud deployment/);
});

test("a path outside every section falls back to Cloud's", () => {
    assert.equal(getWhatsNewSection("/quill/whats-newer").path, "/cloud/whats-new");
});
