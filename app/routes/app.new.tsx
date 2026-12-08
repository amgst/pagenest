import { useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LinksFunction, LoaderFunctionArgs } from "react-router";
import { redirect, useNavigation, useRouteError, useSubmit } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { EMPTY_DATA, PageView } from "../editor/render";
import { newDoc, TEMPLATES } from "../editor/schema";
import newStyles from "../editor/new.css?url";

export const links: LinksFunction = () => [{ rel: "stylesheet", href: newStyles }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  await authenticate.admin(request);
  return null;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const template = TEMPLATES.find((t) => t.id === form.get("template")) ?? TEMPLATES[0];
  const title = String(form.get("title") || "").trim().slice(0, 255) || template.title;
  const page = await prisma.page.create({
    data: { shop: session.shop, title, content: JSON.stringify(newDoc(template.build())) },
  });
  return redirect(`/app/pages/${page.id}`);
};

// Built once per module so thumbnails render identically on server and client.
const PREVIEWS = Object.fromEntries(TEMPLATES.map((t) => [t.id, newDoc(t.build())]));

export default function NewPage() {
  const [template, setTemplate] = useState("launch");
  const [title, setTitle] = useState("");
  const submit = useSubmit();
  const navigation = useNavigation();
  const creating = navigation.state !== "idle" && navigation.formMethod === "POST";
  const chosen = TEMPLATES.find((t) => t.id === template)!;

  const create = () => submit({ template, title }, { method: "post" });

  return (
    <s-page heading="Create page" inlineSize="large">
      <s-link slot="breadcrumb-actions" href="/app">
        Pages
      </s-link>
      <s-button slot="primary-action" variant="primary" onClick={create} loading={creating}>
        Create page
      </s-button>

      <s-section>
        <s-text-field
          label="Page title"
          placeholder={chosen.title}
          value={title}
          onInput={(e) => setTitle(e.currentTarget.value)}
          details="Shown in the browser tab and used for the page URL. You can change it later."
        />
      </s-section>

      <s-section heading="Choose a starting point">
        <div className="pn-templates" role="radiogroup" aria-label="Templates">
          {TEMPLATES.map((t) => (
            <button
              type="button"
              role="radio"
              aria-checked={template === t.id}
              key={t.id}
              className={`pn-template${template === t.id ? " on" : ""}`}
              onClick={() => setTemplate(t.id)}
              onDoubleClick={() => submit({ template: t.id, title }, { method: "post" })}
            >
              <div className="pn-template-thumb" aria-hidden="true">
                {t.id === "blank" ? (
                  <div className="pn-template-blank">+</div>
                ) : (
                  <div className="pn-template-scale">
                    <PageView doc={PREVIEWS[t.id]} data={EMPTY_DATA} mode="live" thumbnail />
                  </div>
                )}
              </div>
              <div className="pn-template-meta">
                <b>{t.name}</b>
                <span>{t.description}</span>
              </div>
            </button>
          ))}
        </div>
      </s-section>
    </s-page>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers: HeadersFunction = (headersArgs) => boundary.headers(headersArgs);
