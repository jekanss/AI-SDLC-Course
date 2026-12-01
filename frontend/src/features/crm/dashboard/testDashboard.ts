import type { Dashboard } from "./queries";

const REVENUE = [52_000, 61_000, 38_500, 74_000, 66_200, 79_000, 88_400, 92_000, 135_000, 140_000, 141_700, 118_400];
const WON = [2, 2, 1, 3, 2, 3, 2, 3, 3, 3, 3, 3];
const LOST = [1, 2, 1, 1, 2, 1, 1, 2, 1, 1, 1, 1];
const MONTHS = [
  "2025-12-01",
  "2026-01-01",
  "2026-02-01",
  "2026-03-01",
  "2026-04-01",
  "2026-05-01",
  "2026-06-01",
  "2026-07-01",
  "2026-08-01",
  "2026-09-01",
  "2026-10-01",
  "2026-11-01",
];

/** The dashboard as in mockup C, on Thursday, November 26, 2026. */
export function sampleDashboard(): Dashboard {
  return {
    today: "2026-11-26",
    summary: { open_deals: 44, open_value: 2_033_500, overdue: 2 },
    open: {
      value: 2_033_500,
      expected_revenue: 835_325,
      deals: 44,
      by_stage: [
        { stage: "new", deals: 14, value: 412_000, expected_revenue: 41_200 },
        { stage: "qualified", deals: 12, value: 538_500, expected_revenue: 134_625 },
        { stage: "proposal", deals: 10, value: 611_000, expected_revenue: 305_500 },
        { stage: "negotiation", deals: 8, value: 472_000, expected_revenue: 354_000 },
      ],
    },
    this_month: { revenue: 118_400, deals: 3 },
    last_month: { revenue: 141_700, deals: 3 },
    year: { revenue: 1_086_200, won: 30, lost: 15, win_rate: 30 / 45 },
    months: MONTHS.map((month, i) => ({ month, revenue: REVENUE[i], won: WON[i], lost: LOST[i] })),
    funnel: [
      { stage: "new", value: 3_500_000, deals: 89 },
      { stage: "qualified", value: 3_000_000, deals: 72 },
      { stage: "proposal", value: 2_400_000, deals: 56 },
      { stage: "negotiation", value: 1_600_000, deals: 41 },
      { stage: "won", value: 1_086_200, deals: 30 },
    ],
    follow_ups: {
      overdue: [
        {
          id: 11,
          type: "call",
          description: "Confirm pallet volumes for the Q1 contract",
          follow_up_date: "2026-11-19",
          record: {
            kind: "contact",
            id: 5,
            name: "Daniel Brennan",
            organization: { id: 2, name: "Halvorsen Freight" },
          },
        },
        {
          id: 12,
          type: "note",
          description: "Check whether procurement has signed off",
          follow_up_date: "2026-11-24",
          record: { kind: "deal", id: 7, name: "Claims portal build", organization: { id: 3, name: "Corvid Health" } },
        },
      ],
      upcoming: [
        {
          id: 13,
          type: "email",
          description: "Send the updated quote",
          follow_up_date: "2026-11-26",
          record: { kind: "deal", id: 8, name: "POS upgrade, 40 stores", organization: null },
        },
        {
          id: 14,
          type: "call",
          description: "Intro call with their CFO",
          follow_up_date: "2026-11-27",
          record: { kind: "contact", id: 9, name: "Tomás Herrera", organization: { id: 4, name: "Vellmar Precision" } },
        },
        {
          id: 15,
          type: "note",
          description: "Prepare the demo environment",
          follow_up_date: "2026-11-30",
          record: { kind: "deal", id: 10, name: "Clinic scheduling suite", organization: null },
        },
      ],
    },
    recent: [
      {
        kind: "stage_change",
        id: 3,
        date: "2026-11-26",
        changed_at: "2026-11-26T11:02:00-05:00",
        from_stage: "proposal",
        to_stage: "negotiation",
        deal: { id: 8, name: "POS upgrade, 40 stores" },
      },
      {
        kind: "activity",
        id: 40,
        type: "call",
        description: "Went through the rollout plan. They want a pilot at two clinics first.",
        date: "2026-11-26",
        occurred_on: "2026-11-26",
        follow_up_date: null,
        done: false,
        created_at: "2026-11-26T09:47:00-05:00",
        created_by: { id: "u-ana", name: "Ana Ruiz" },
        contact: { id: 6, name: "Priya Natarajan" },
        deal: null,
      },
      {
        kind: "activity",
        id: 41,
        type: "note",
        description: "Budget approved for 2027.",
        date: "2026-11-24",
        occurred_on: "2026-11-24",
        follow_up_date: null,
        done: false,
        created_at: "2026-11-24T09:00:00-05:00",
        created_by: { id: "sample-data", name: "Sample data" },
        contact: null,
        deal: { id: 10, name: "Clinic scheduling suite" },
      },
    ],
  };
}

/** A new install with nothing in it yet. */
export function emptyDashboard(): Dashboard {
  return {
    today: "2026-11-26",
    summary: { open_deals: 0, open_value: 0, overdue: 0 },
    open: {
      value: 0,
      expected_revenue: 0,
      deals: 0,
      by_stage: ["new", "qualified", "proposal", "negotiation"].map((stage) => ({
        stage: stage as "new",
        deals: 0,
        value: 0,
        expected_revenue: 0,
      })),
    },
    this_month: { revenue: 0, deals: 0 },
    last_month: { revenue: 0, deals: 0 },
    year: { revenue: 0, won: 0, lost: 0, win_rate: null },
    months: MONTHS.map((month) => ({ month, revenue: 0, won: 0, lost: 0 })),
    funnel: ["new", "qualified", "proposal", "negotiation", "won"].map((stage) => ({
      stage: stage as "new",
      value: 0,
      deals: 0,
    })),
    follow_ups: { overdue: [], upcoming: [] },
    recent: [],
  };
}
