// Shared layout for the public (non-embedded) pages: landing, sign-in notice and privacy policy.
import type { ReactNode } from "react";

export const SUPPORT_EMAIL = "admin@wbify.com";
export const APP_NAME = "PageNest";

const styles = {
  main: {
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    background: "linear-gradient(135deg, #fff1ed, #f9eee7 55%, #eef1e8)",
    color: "#25272d",
    padding: "48px 24px 32px",
    boxSizing: "border-box" as const,
  },
  logo: {
    width: 56,
    height: 56,
    margin: "0 auto 20px",
    borderRadius: 16,
    background: "#e94d59",
    color: "#fff",
    display: "grid",
    placeItems: "center",
    fontSize: 30,
    textDecoration: "none",
  },
  footer: { marginTop: "auto", paddingTop: 40, fontSize: 13, color: "#777", textAlign: "center" as const },
  link: { color: "#d43f4b" },
};

export function PublicPage({
  children,
  width = 560,
  align = "center",
}: {
  children: ReactNode;
  width?: number;
  align?: "center" | "left";
}) {
  return (
    <main style={styles.main}>
      <div style={{ maxWidth: width, width: "100%", textAlign: align, margin: "auto 0" }}>
        <a href="/" style={styles.logo} aria-label={`${APP_NAME} home`}>
          ✦
        </a>
        {children}
      </div>
      <footer style={styles.footer}>
        © {new Date().getFullYear()} {APP_NAME} by Wbify ·{" "}
        <a href="/privacy" style={styles.link}>
          Privacy policy
        </a>{" "}
        ·{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} style={styles.link}>
          {SUPPORT_EMAIL}
        </a>
      </footer>
    </main>
  );
}
