"use client";

// Haunted on purpose: next/router only works in the Pages Router. Inside the App Router
// this should be next/navigation. Graft flags it with the `next/router-in-app-dir` rule.
import { useRouter } from "next/router";
import _ from "lodash";

export default function DashboardPage() {
  const router = useRouter();
  const sections = _.uniq(["graves", "ghosts", "graves"]);

  return (
    <section>
      <h1>Dashboard</h1>
      {sections.map((s) => (
        <button key={s} onClick={() => router.push(`/dashboard/${s}`)}>
          {s}
        </button>
      ))}
    </section>
  );
}
