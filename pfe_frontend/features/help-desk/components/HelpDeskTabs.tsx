"use client";

import { useMemo, useState } from "react";

import AIPropertyAdvisor from "@/features/help-desk/components/AIPropertyAdvisor";
import SmartHelpDesk from "@/features/help-desk/components/SmartHelpDesk";
import { resolveHelpDeskTab, type HelpDeskTab } from "@/features/help-desk/aiAdvisor";

const tabs: Array<{ id: HelpDeskTab; label: string; icon: string }> = [
  { id: "support", label: "Support Assistant", icon: "fa-solid fa-screwdriver-wrench" },
  { id: "ai", label: "AI Property Advisor", icon: "fa-solid fa-brain" },
];

// Renders the help desk tabs component.
export default function HelpDeskTabs() {
  const [activeTab, setActiveTab] = useState<HelpDeskTab>(resolveHelpDeskTab("support"));

  const activeConfig = useMemo(() => tabs.find((tab) => tab.id === activeTab) || tabs[0], [activeTab]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-surface p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? "border-brand/40 bg-brand/10 text-brand"
                  : "border-border bg-surface text-foreground hover:border-brand/25 hover:text-brand"
              }`}
            >
              <i className={tab.icon} aria-hidden="true" />
              {tab.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Active tab: <span className="font-semibold text-foreground">{activeConfig.label}</span>
        </p>
      </div>

      {activeTab === "support" ? <SmartHelpDesk /> : <AIPropertyAdvisor />}
    </div>
  );
}
