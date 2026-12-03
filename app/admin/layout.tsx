import "./admin.css";

export const metadata = { title: "Admin", robots: { index: false } };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="admin">{children}</div>;
}
