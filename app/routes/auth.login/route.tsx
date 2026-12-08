// Reached when a request needs a Shopify session but has none. Merchants are never asked to type their
// shop domain (App Store rule 2.3.1): a request carrying ?shop= (the install link, or reopening the app
// from the admin) goes straight to Shopify's sign-in; anything else is told where to open the app.
import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { login } from "../../shopify.server";
import { APP_NAME, PublicPage } from "../../components/PublicPage";

export const meta: MetaFunction = () => [{ title: `Open ${APP_NAME} from Shopify` }];

export const loader = async ({ request }: LoaderFunctionArgs) => {
  if (new URL(request.url).searchParams.get("shop")) {
    await login(request); // throws a redirect to Shopify's OAuth for a valid shop
  }
  return null;
};

export default function Auth() {
  return (
    <PublicPage>
      <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Open {APP_NAME} from your Shopify admin</h1>
      <p style={{ fontSize: 16, lineHeight: 1.6, color: "#555" }}>
        {APP_NAME} runs inside Shopify. Go to your Shopify admin, choose <strong>Apps</strong>, then{" "}
        <strong>{APP_NAME}</strong>. New to {APP_NAME}? Install it from the Shopify App Store.
      </p>
      <p style={{ marginTop: 24 }}>
        <a
          href="https://admin.shopify.com/"
          style={{
            display: "inline-block",
            background: "#e94d59",
            color: "#fff",
            padding: "12px 22px",
            borderRadius: 999,
            fontWeight: 600,
            textDecoration: "none",
          }}
        >
          Go to Shopify admin
        </a>
      </p>
    </PublicPage>
  );
}
