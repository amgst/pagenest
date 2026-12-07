// Upload an image to the shop's Files (Content > Files) and return its CDN URL.
import { gql, type Admin } from "./shopify-data.server";

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/gif", "image/webp"];

export class UploadError extends Error {}

export async function uploadImage(admin: Admin, file: File, alt = ""): Promise<string> {
  if (!ALLOWED.includes(file.type)) throw new UploadError("Use a JPG, PNG, GIF or WebP image.");
  if (file.size > MAX_BYTES) throw new UploadError("Images must be under 20 MB.");

  const staged = await gql(
    admin,
    `#graphql
      mutation PageNestStage($input: [StagedUploadInput!]!) {
        stagedUploadsCreate(input: $input) {
          stagedTargets { url resourceUrl parameters { name value } }
          userErrors { field message }
        }
      }`,
    {
      input: [
        {
          filename: file.name || "image",
          mimeType: file.type,
          resource: "IMAGE",
          httpMethod: "POST",
          fileSize: String(file.size),
        },
      ],
    },
  );
  const stageErrors = staged.stagedUploadsCreate.userErrors;
  if (stageErrors.length) throw new UploadError(stageErrors[0].message);
  const target = staged.stagedUploadsCreate.stagedTargets[0];

  const form = new FormData();
  for (const { name, value } of target.parameters) form.append(name, value);
  form.append("file", file);
  const upload = await fetch(target.url, { method: "POST", body: form });
  if (!upload.ok) throw new UploadError(`Upload failed (${upload.status}).`);

  const created = await gql(
    admin,
    `#graphql
      mutation PageNestFile($files: [FileCreateInput!]!) {
        fileCreate(files: $files) {
          files { id fileStatus ... on MediaImage { image { url } } }
          userErrors { field message code }
        }
      }`,
    { files: [{ originalSource: target.resourceUrl, contentType: "IMAGE", alt: alt.slice(0, 512) }] },
  );
  const fileErrors = created.fileCreate.userErrors;
  if (fileErrors.length) throw new UploadError(fileErrors[0].message);
  const fileNode = created.fileCreate.files[0];
  if (fileNode.image?.url) return fileNode.image.url;

  // Shopify processes images asynchronously; poll briefly for the CDN URL.
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 750));
    const res = await gql(
      admin,
      `#graphql
        query PageNestFileStatus($id: ID!) {
          node(id: $id) {
            ... on MediaImage { fileStatus fileErrors { message } image { url } }
          }
        }`,
      { id: fileNode.id },
    );
    const node = res.node;
    if (node?.image?.url) return node.image.url;
    if (node?.fileStatus === "FAILED") {
      throw new UploadError(node.fileErrors?.[0]?.message || "Shopify couldn't process this image.");
    }
  }
  throw new UploadError("The image is still processing. Try again in a moment.");
}
