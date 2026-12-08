// Public privacy policy, linked from the App Store listing and the app's footer.
// Keep it in step with what the app actually stores: prisma/schema.prisma and the webhook handlers.
import type { MetaFunction } from "react-router";
import { APP_NAME, PublicPage, SUPPORT_EMAIL } from "../components/PublicPage";

const UPDATED = "December 8, 2026";

export const meta: MetaFunction = () => [
  { title: `Privacy policy · ${APP_NAME}` },
  { name: "description", content: `How ${APP_NAME} collects, uses and deletes data from Shopify stores.` },
];

const h2 = { fontSize: 20, margin: "32px 0 8px" };
const p = { fontSize: 15, lineHeight: 1.7, color: "#3a3d44", margin: "0 0 12px" };
const li = { fontSize: 15, lineHeight: 1.7, color: "#3a3d44", marginBottom: 6 };

export default function Privacy() {
  const email = (
    <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: "#d43f4b" }}>
      {SUPPORT_EMAIL}
    </a>
  );
  return (
    <PublicPage width={720} align="left">
      <h1 style={{ fontSize: 34, margin: "0 0 4px" }}>Privacy policy</h1>
      <p style={{ ...p, color: "#777" }}>Last updated {UPDATED}</p>

      <p style={p}>
        {APP_NAME} (&ldquo;the app&rdquo;, &ldquo;we&rdquo;) is a page builder for Shopify stores, provided by Wbify.
        This policy explains what information the app collects when a merchant installs it, how that information
        is used, and how it is deleted.
      </p>

      <h2 style={h2}>Information we collect</h2>
      <p style={p}>When you install {APP_NAME}, Shopify gives the app access to your store. We store:</p>
      <ul style={{ paddingLeft: 22, margin: "0 0 12px" }}>
        <li style={li}>
          <strong>Store details:</strong> your store&rsquo;s myshopify.com domain, the access scopes you approved,
          and the access tokens Shopify issues so the app can act on your behalf.
        </li>
        <li style={li}>
          <strong>Pages you build:</strong> page titles, URL handles, layout and text, SEO title and description,
          and the IDs of the products and collections a page shows.
        </li>
      </ul>
      <p style={p}>We do not store:</p>
      <ul style={{ paddingLeft: 22, margin: "0 0 12px" }}>
        <li style={li}>
          <strong>Customer data.</strong> Newsletter and contact forms on your pages submit directly to Shopify,
          which stores them in your Shopify admin. {APP_NAME} never receives them.
        </li>
        <li style={li}>
          <strong>Images you upload.</strong> They are saved to your store&rsquo;s Files in Shopify.
        </li>
        <li style={li}>
          <strong>Product details</strong> such as prices, images and stock. The app reads them from Shopify when
          it shows or publishes a page.
        </li>
        <li style={li}>
          <strong>Payment information</strong>, and we do not use tracking or advertising cookies.
        </li>
      </ul>

      <h2 style={h2}>How we use information</h2>
      <p style={p}>
        We use this information only to provide the app: to show your pages in the editor, publish them to your
        online store, and keep product details on published pages up to date when you change products in
        Shopify. We do not sell or rent information, and we do not use it for advertising.
      </p>

      <h2 style={h2}>Sharing and service providers</h2>
      <p style={p}>
        The app runs on Vercel (hosting) and Neon (database), which process data on our behalf to run the
        service. Information may be processed in the United States and other countries where these providers
        operate. We may also disclose information if the law requires it.
      </p>

      <h2 style={h2}>Retention and deletion</h2>
      <ul style={{ paddingLeft: 22, margin: "0 0 12px" }}>
        <li style={li}>When you uninstall the app, we delete your store&rsquo;s access tokens straight away.</li>
        <li style={li}>
          Your pages are kept for 48 hours in case you reinstall. Shopify then asks us to erase your store&rsquo;s
          data, and we delete all of it.
        </li>
        <li style={li}>
          Pages you published remain in your Shopify store as regular pages. You can edit or delete them in
          Shopify under Online Store › Pages.
        </li>
      </ul>

      <h2 style={h2}>Security</h2>
      <p style={p}>
        All traffic to the app is encrypted with HTTPS. Access tokens are kept in a private database that only
        the app can reach.
      </p>

      <h2 style={h2}>Your rights</h2>
      <p style={p}>
        You can ask us for a copy of the information we hold about your store, or ask us to correct or delete
        it, by emailing {email}. If you are in the European Economic Area or the United Kingdom, you can also
        complain to your local data protection authority.
      </p>

      <h2 style={h2}>Changes</h2>
      <p style={p}>
        If we change this policy, we will post the new version on this page and update the date at the top.
      </p>

      <h2 style={h2}>Contact</h2>
      <p style={p}>Questions about this policy or your data: {email}.</p>
    </PublicPage>
  );
}
