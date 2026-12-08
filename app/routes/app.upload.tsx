// POST multipart { file, alt? } -> { url } of the image in the shop's Files.
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import { uploadImage, UploadError } from "../lib/files.server";
import { ACCESS_DENIED_MESSAGE, isAccessDenied } from "../lib/shopify-data.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return Response.json({ error: "Choose an image to upload." }, { status: 400 });
  }
  try {
    const url = await uploadImage(admin, file, String(form.get("alt") ?? ""));
    return Response.json({ url });
  } catch (err) {
    const message =
      err instanceof UploadError
        ? err.message
        : isAccessDenied(err)
          ? ACCESS_DENIED_MESSAGE
          : "Upload failed. Please try again.";
    if (!(err instanceof UploadError)) console.error("PageNest upload failed", err);
    return Response.json({ error: message }, { status: 400 });
  }
};
