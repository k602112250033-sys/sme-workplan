import { getDb } from "../api/queries/connection";
import { actions, weeklyUpdates, sections } from "./schema";
import seedActions from "./seed-actions.json";

interface SeedAction {
  source: string;
  code: string;
  action: string;
  detail: string | null;
  link: string | null;
  startDate: string | null;
  endDate: string | null;
  pic: string | null;
  product: string | null;
  goal: string | null;
  persona: string | null;
  status: string;
  weeklyNotes: Record<string, string>;
}

function sectionForSource(source: string): string {
  const s = source.trim();
  if (/^ps\s*sme/i.test(s)) return "PS SME";
  if (/^ps\s*ceo|^psceo/i.test(s)) return "PS CEO";
  return "Ad-hoc";
}

async function seed() {
  const db = getDb();
  const existing = await db.select({ id: actions.id }).from(actions).limit(1);
  if (existing.length > 0) {
    console.log("Actions already exist — skipping seed.");
    process.exit(0);
  }
  console.log("Seeding sections...");
  const secIds: Record<string, number> = {};
  let secSort = 0;
  for (const name of ["PS SME", "PS CEO", "Ad-hoc"]) {
    secSort += 1;
    const [r] = await db.insert(sections).values({ name, sortOrder: secSort });
    secIds[name] = r.insertId;
  }
  console.log(`Seeding ${seedActions.length} actions...`);
  let sort = 0;
  for (const item of seedActions as SeedAction[]) {
    sort += 1;
    const [res] = await db.insert(actions).values({
      sectionId: secIds[sectionForSource(item.source)],
      source: item.source,
      code: item.code,
      action: item.action,
      detail: item.detail,
      link: item.link,
      startDate: item.startDate,
      endDate: item.endDate,
      pic: item.pic,
      product: item.product,
      goal: item.goal,
      persona: item.persona,
      status: item.status || "Not started",
      sortOrder: sort,
    });
    const actionId = res.insertId;
    for (const [weekKey, note] of Object.entries(item.weeklyNotes)) {
      await db.insert(weeklyUpdates).values({ actionId, weekKey, note });
    }
  }
  console.log("Done.");
  process.exit(0);
}

seed();
