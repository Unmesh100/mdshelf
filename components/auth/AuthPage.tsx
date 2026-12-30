import type { ReactNode } from "react";
import { ClothSpines } from "@/components/ClothSpines";
import { bookStyle } from "@/lib/format";
import { PLAN } from "@/lib/site";

const POINTS = [
  { title: "One account, everywhere", body: "It says who you are and whether the plan is on it." },
  { title: "Your work stays in this browser", body: "Progress, notes and code are kept on this device, not on the account." },
  { title: "One price, paid once", body: `${PLAN.price} opens every book and every room for good.` },
];

/** The frame of the sign-in pages: the words and shelf on the left, the form on a leaf to the right. */
export function AuthPage({ title, lead, children }: { title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <main id="main" className="auth-page" style={bookStyle("#2443d6")}>
      <div className="auth-grid">
        <div className="auth-copy">
          <div>
            <p className="auth-kicker">Account</p>
            <h1 className="display auth-title">{title}</h1>
            <p className="lead auth-lead">{lead}</p>
          </div>
          <ul className="auth-points">
            {POINTS.map((point, i) => (
              <li key={point.title}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{point.title}</strong>
                  <p>{point.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <ClothSpines className="auth-shelf" />
        </div>
        <div className="auth-form-col">
          <div className="auth-leaf">{children}</div>
        </div>
      </div>
    </main>
  );
}
