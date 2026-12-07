import type { LoaderFunctionArgs, MetaFunction } from "react-router";
import { redirect } from "react-router";

export const meta: MetaFunction = () => [
  { title: "PageNest – Drag-and-drop page builder for Shopify" },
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
    <main
      style={{
        fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "linear-gradient(135deg, #fff1ed, #f9eee7 55%, #eef1e8)",
        color: "#25272d",
        padding: 24,
      }}
    >
      <div style={{ maxWidth: 560, textAlign: "center" }}>
        <div
          style={{
            width: 56,
            height: 56,
            margin: "0 auto 20px",
            borderRadius: 16,
            background: "#e94d59",
            color: "#fff",
            display: "grid",
            placeItems: "center",
            fontSize: 30,
          }}
        >
          ✦
        </div>
        <h1 style={{ fontSize: 40, margin: "0 0 12px" }}>PageNest</h1>
        <p style={{ fontSize: 18, lineHeight: 1.6, color: "#555" }}>
          A drag-and-drop page builder for Shopify. Design landing pages with live products, then publish them to
          your online store in one click.
        </p>
        <p style={{ fontSize: 14, color: "#777", marginTop: 28 }}>
          Install PageNest from the Shopify App Store, or open it from your Shopify admin.
        </p>
      </div>
    </main>
  );
}
