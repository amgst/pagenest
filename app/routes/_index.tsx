import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { redirect } from "react-router";
import { APP_NAME, PublicPage } from "../components/PublicPage";

export const meta: MetaFunction = () => [
  { title: `${APP_NAME} – Drag-and-drop page builder for Shopify` },
  { name: "description", content: "Build beautiful landing, about and FAQ pages with live products and publish them to your Shopify store." },
];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const url = new URL(request.url);
  // Opened from the Shopify admin (or the install flow): go to the app.
  if (url.searchParams.get("shop")) {
    throw redirect(`/app?${url.searchParams.toString()}`);
  }
  return null;
};

export default function Landing() {
  return (
    <PublicPage>
      <h1 style={{ fontSize: 40, margin: "0 0 12px" }}>{APP_NAME}</h1>
      <p style={{ fontSize: 18, lineHeight: 1.6, color: "#555" }}>
        A drag-and-drop page builder for Shopify. Design landing pages with live products, then publish them to your
        online store in one click.
      </p>
      <p style={{ fontSize: 14, color: "#777", marginTop: 28 }}>
        Install {APP_NAME} from the Shopify App Store, or open it from your Shopify admin.
      </p>
    </PublicPage>
  );
}
