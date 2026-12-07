// Smoke test: the editor renders server-side with every block type on the page.
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToString } from "react-dom/server";
import { createMemoryRouter, RouterProvider } from "react-router";
import { Editor } from "../app/editor/Editor";
import { EMPTY_DATA } from "../app/editor/render";
import { BLOCKS, createBlock, newDoc } from "../app/editor/schema";

test("editor renders with every block type", () => {
  const doc = newDoc(BLOCKS.map((b) => createBlock(b.type)));
  const router = createMemoryRouter([
    {
      path: "/",
      element: (
        <Editor
          initialDoc={doc}
          initialTitle="Test page"
          initialHandle="test-page"
          initialData={EMPTY_DATA}
          initialMeta={{ id: "1", isPublished: true, hasChanges: true, shopifyPageId: "gid://shopify/Page/1" }}
          shopUrl="https://example.com"
          shopName="Example"
          loadWarning={null}
        />
      ),
    },
  ]);
  const html = renderToString(<RouterProvider router={router} />);
  assert.match(html, /Publish changes/);
  assert.match(html, /Unpublished changes/);
  for (const b of BLOCKS) assert.ok(html.includes(b.label), `missing ${b.label}`);
});
