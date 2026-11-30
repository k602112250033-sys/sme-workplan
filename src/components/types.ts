// Shared frontend types matching tRPC payloads (superjson: createdAt là Date)
export interface NoteValue {
  text: string;
  color: "black" | "red";
  bold: boolean;
}

export interface ActionWithNotes {
  id: number;
  meetingId: number | null;
  sectionId: number | null;
  source: string;
  code: string;
  action: string;
  detail: string | null;
  actionVi: string | null;
  detailVi: string | null;
  actionEn: string | null;
  detailEn: string | null;
  link: string | null;
  startDate: string | null;
  endDate: string | null;
  pic: string | null;
  product: string | null;
  goal: string | null;
  persona: string | null;
  status: string;
  sortOrder: number;
  createdAt: Date;
  weeklyNotes: Record<string, NoteValue>;
}

export interface Section {
  id: number;
  name: string;
  sortOrder: number;
  createdAt: Date;
}

export interface Meeting {
  id: number;
  title: string;
  meetingDate: string;
  language: string;
  transcript: string | null;
  notes: string | null;
  momVi: string | null;
  momEn: string | null;
  createdAt: Date;
}

export interface Survey {
  id: number;
  persona: string;
  objective: string;
  customerName: string;
  mst: string;
  industry: string;
  surveyDate: string;
  language: string;
  transcript: string | null;
  notes: string | null;
  summary: string | null;
  summaryEn: string | null;
  createdAt: Date;
}

export interface ProposedAction {
  actionEn: string;
  actionVi: string;
  detailEn: string | null;
  detailVi: string | null;
  pic: string | null;
  startDate: string | null;
  endDate: string | null;
  product: string | null;
  goal: string | null;
  persona: string | null;
  status: string;
  selected: boolean;
}
