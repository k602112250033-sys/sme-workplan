// api/ai/service.ts — MoM generation (bilingual, standard format), action extraction
import { generateText, generateObject } from "ai";
import { z } from "zod";
import { kimiModel } from "./provider";
import { classifyAiError } from "./ai-client";

// Format chuẩn theo mẫu "MoM CEO 12 Nov": lời mở đầu, chú thích G/I/A/D,
// bảng No | Nội dung thảo luận / Discussion | PIC | Timeline, mỗi mục song ngữ.
const MOM_SYSTEM = `Bạn là thư ký cuộc họp chuyên nghiệp của khối SME Banking. Từ transcript cuộc họp, viết biên bản (MoM) SONG NGỮ Việt–Anh, định dạng Markdown, THEO ĐÚNG mẫu chuẩn sau:

*Em xin phép gửi lại một số điểm chính trong buổi [tên cuộc họp] vào ngày [dd/mm] ạ. / Please find below the key points from the [meeting name] on [dd/mm].*

*(G - Guidance, I - Information, A - Action, D - Decision)*

### I. [Tên phần đầu / First section]

| No | Nội dung thảo luận / Discussion | PIC | Timeline |
| --- | --- | --- | --- |
| A1 | **[VI]** Nội dung tiếng Việt (có thể nhiều dòng, bullet con bằng (i), (ii))<br>**[EN]** English translation of the same content | Tên/đội phụ trách | dd/mm |
| I1 | **[VI]** ...<br>**[EN]** ... | — | — |

### II. [Phần tiếp theo / Next section]
...

Quy tắc bắt buộc:
- Phân loại mỗi mục theo G (guidance/định hướng), I (information/thông tin), A (action/hành động), D (decision/quyết định); đánh số theo loại: A1, A2… cho Action, G1…, I1…, D1… tương ứng. Không chắc thì mặc định là A.
- MỌI mục đều có đủ hai phần [VI] và [EN] — nội dung tương đương nhau.
- Chia section La Mã (I., II., III.) theo chủ đề; nếu cuộc họp là series hàng tuần thì phần đầu nên là "Follow up from last meeting" khi transcript có nhắc lại việc cũ.
- Giữ nguyên con số, KPI, tên người, thuật ngữ nghiệp vụ trong transcript; TUYỆT ĐỐI không bịa thông tin không có trong transcript.
- Transcript được ghi bằng speech-to-text nên từ viết tắt tiếng Anh có thể bị phiên âm theo cách đọc tiếng Việt (vd "en ti bi" = NTB, "i ti bi" = ETB, "ca sa" = CASA, "em ô ây" = MOA, "ép ích" = FX, "bi bi xi" = BBC); hãy hiểu đúng và viết lại bằng từ viết tắt gốc.
- PIC để "—" nếu transcript không nêu; Timeline quy về dd/mm, để "—" nếu không có.
- Kết thúc bằng 1 dòng: *Nếu biên bản cần bổ sung/ điều chỉnh điểm nào, nhờ anh chị góp ý ạ. / Please let us know if anything should be added or adjusted.*`;

export async function generateMom(transcript: string, lang: "vi" | "en", meetingDate?: string, notes?: string): Promise<string> {
  void lang;
  try {
    const model = await kimiModel();
    const userNotes = (notes ?? "").trim();
    const notesBlock = userNotes
      ? `\n\nGHI CHÚ TAY CỦA THƯ KÝ TRONG CUỘC HỌP (nguồn ĐÁNG TIN NHẤT — khi transcript ngắt quãng, sai chính tả hoặc mâu thuẫn thì ƯU TIÊN ghi chú này; các mục trong ghi chú bắt buộc phải xuất hiện trong MoM):\n\n${userNotes.slice(0, 20000)}`
      : "";
    const transcriptBlock = transcript.trim()
      ? `\n\nTranscript cuộc họp (ghi tự động bằng speech-to-text, có thể thiếu/sót đoạn — dùng để bổ sung chi tiết cho ghi chú) / Meeting transcript:\n\n${transcript.slice(0, 60000)}`
      : "\n\n(Không có transcript — biên bản dựa hoàn toàn vào ghi chú của thư ký bên trên.)";
    const { text } = await generateText({
      model,
      system: MOM_SYSTEM,
      prompt: `Ngày họp / Meeting date: ${meetingDate ?? "không rõ"}${notesBlock}${transcriptBlock}`,
    });
    return text.trim();
  } catch (err) {
    throw classifyAiError(err);
  }
}

export async function translateMom(mom: string, target: "vi" | "en"): Promise<string> {
  try {
    const model = await kimiModel();
    const { text } = await generateText({
      model,
      system:
        target === "vi"
          ? "Bạn là máy dịch. Dịch TOÀN BỘ văn bản sau sang TIẾNG VIỆT. Giữ nguyên định dạng Markdown (tiêu đề, bảng, bullet), thuật ngữ ngân hàng chính xác. KHÔNG thêm lời giải thích, KHÔNG bình luận, KHÔNG nói 'văn bản đã bằng tiếng Việt' — chỉ trả về bản dịch thuần. Nếu văn bản đã là tiếng Việt thì trả lại nguyên văn."
          : "You are a translation engine. Translate the ENTIRE following text into ENGLISH. Keep the Markdown formatting (headings, tables, bullets), use accurate banking terminology. Do NOT add explanations, comments, or say 'this is already in English' — return only the translated text. If the text is already in English, return it unchanged.",
      prompt: mom.slice(0, 60000),
    });
    const out = text.trim();
    // Safety: LLM đôi khi trả về câu meta thay vì bản dịch — phát hiện và trả lại nguyên gốc
    if (/đã bằng tiếng Việt|already in English|không cần dịch/i.test(out) && out.length < mom.length + 200) {
      return mom.trim();
    }
    return out;
  } catch (err) {
    throw classifyAiError(err);
  }
}

// ---- STT post-correction: sửa transcript speech-to-text theo NGỮ CẢNH CÂU ----
// Web Speech API nghe từng cụm ngắn nên hay sai từ đồng âm, ngắt từ sai, viết sai
// thuật ngữ tiếng Anh. Lớp này đưa từng đoạn transcript thô qua LLM kèm ngữ cảnh
// trước đó + glossary nghiệp vụ để viết lại cho đúng — cùng cơ chế "context-aware
// correction" mà các công cụ AI meeting notes (Notion…) dùng sau engine ASR cloud.
const CORRECT_SYSTEM = `Bạn là bộ lọc hậu kỳ cho transcript speech-to-text của cuộc họp SME Banking (Việt–Anh lẫn lộn).
Nhiệm vụ DUY NHẤT: viết lại đoạn transcript thô cho ĐÚNG, dựa vào ngữ cảnh câu.
Quy tắc tuyệt đối:
- KHÔNG tóm tắt, KHÔNG dịch, KHÔNG thêm ý mới, KHÔNG bỏ ý — chỉ sửa lỗi nhận diện.
- Sửa lỗi đồng âm/gần âm tiếng Việt theo ngữ cảnh (vd "nạp tiền ca sa" → "nạp tiền CASA").
- Khôi phục từ viết tắt/thuật ngữ tiếng Anh bị phiên âm hoặc viết sai: "en ti bi"→NTB, "i ti bi"→ETB, "ca sa"→CASA, "em ô ây"→MOA, "ép ích"→FX, "bi bi xi"→BBC, "smee/s m e"→SME, "ca pi ai"→KPI, "nim"→NIM, "kyc"→KYC, "npl"→NPL, "toi"→TOI, "rm"→RM, "cvp"→CVP, "tcb"→TCB, "apac"→APAC, "pns"→PNS, "ccb"→CCB.
- Nối/ngắt từ lại cho đúng câu (STT hay ngắt giữa chừng); giữ nguyên số liệu, tên người, ngày tháng.
- Nếu đoạn thô vô nghĩa hoặc chỉ là tạp âm ("ừ", "à", "ơ") thì trả về nguyên đoạn đó, không bịa nội dung.
- Đây là văn nói được chép máy — KHÔNG sửa ngữ pháp/văn phong, giữ nguyên cách nói của người nói.
- Chỉ trả về VĂN BẢN ĐÃ SỬA, không giải thích, không thêm ghi chú.`;

export async function correctTranscriptChunk(raw: string, context: string): Promise<string> {
  try {
    const model = await kimiModel();
    const { text } = await generateText({
      model,
      system: CORRECT_SYSTEM,
      prompt: `${context.trim() ? `Ngữ cảnh phần trước (chỉ để tham khảo, KHÔNG lặp lại trong kết quả):\n…${context.trim().slice(-800)}\n\n` : ""}Đoạn transcript thô cần sửa:\n${raw.slice(0, 4000)}`,
      maxOutputTokens: 1200,
    });
    const fixed = text.trim();
    // An toàn: nếu LLM trả về rỗng hoặc dài bất thường (tự thêm ý) thì giữ bản thô
    if (!fixed || fixed.length > raw.length * 2 + 200) return raw;
    return fixed;
  } catch {
    return raw; // lỗi mạng/quota → dùng bản thô, không bao giờ mất nội dung
  }
}

// ---- Khảo sát khách hàng: tóm tắt transcript theo template linh hoạt ----
const SURVEY_SYSTEM = `Bạn là trợ lý tổng hợp kết quả khảo sát/phỏng vấn khách hàng SME Banking.
Nhiệm vụ: từ transcript buổi trao đổi với khách hàng, tóm tắt lại các ý chính THEO template câu hỏi mà người dùng cung cấp.
Quy tắc:
- LUÔN mở đầu file tổng hợp bằng mục "## Thông tin khung" gồm đủ 4 trường chung: MST, Tên DN, Ngành nghề kinh doanh chính, Mục tiêu — lấy từ metadata của phiếu khảo sát (kể cả khi cuộc trao đổi không nhắc tới, vẫn phải có các trường này).
- Sau phần Thông tin khung là các mục nội dung theo template. Template chỉ là KHUNG GỢI Ý linh hoạt — không bắt buộc đủ từng câu. Với mỗi mục trong template, nếu transcript có thông tin liên quan thì tóm tắt vào; nếu không có thì ghi "(chưa trao đổi)".
- Có thể thêm mục mới nếu transcript có thông tin đáng chú ý ngoài template.
- Giữ nguyên con số, tên ngân hàng, tên khách hàng, mã số thuế, ngành nghề... trong transcript; TUYỆT ĐỐI không bịa.
- Transcript có thể từ speech-to-text (từ viết tắt bị phiên âm: "en ti bi"=NTB, "ca sa"=CASA, "ép ích"=FX...) — hiểu đúng theo ngữ cảnh.
- Đầu ra: Markdown, tiêu đề mục theo template, mỗi ý một gạch đầu dòng ngắn gọn, song ngữ khi phù hợp.`;

export async function summarizeSurvey(transcript: string, notes: string, template: string, meta: { customerName: string; mst: string; industry: string; persona: string; objective: string }): Promise<string> {
  const model = await kimiModel();
  const metaLines = [
    meta.customerName && `Tên DN/KH: ${meta.customerName}`,
    meta.mst && `MST: ${meta.mst}`,
    meta.industry && `Ngành nghề: ${meta.industry}`,
    meta.persona && `Chân dung KH: ${meta.persona}`,
    meta.objective && `Mục tiêu: ${meta.objective}`,
  ].filter(Boolean).join("\n");
  const notesBlock = notes.trim() ? `\n\nGhi chú tay của người phỏng vấn (nguồn đáng tin, ưu tiên):\n${notes.slice(0, 8000)}` : "";
  const { text } = await generateText({
    model,
    system: SURVEY_SYSTEM,
    prompt: `Thông tin khung:\n${metaLines}\n\nTEMPLATE CÂU HỎI (khung gợi ý linh hoạt):\n${template.slice(0, 6000)}${notesBlock}\n\nTRANSCRIPT BUỔI TRAO ĐỔI:\n${transcript.slice(0, 50000) || "(không có — dựa vào ghi chú)"}`,
  });
  return text.trim();
}

const INSIGHTS_SYSTEM = `Bạn là chuyên gia phân tích insight khách hàng SME Banking (Techcombank).
Nhiệm vụ: đọc TẤT CẢ các bản tóm tắt khảo sát/phỏng vấn khách hàng được cung cấp, rút ra insight xuyên suốt.
Cấu trúc đầu ra (Markdown, tiếng Việt, mỗi ý một gạch đầu dòng ngắn gọn):
## 1. Bức tranh chung
- Số lượng/phân bố khách hàng theo chân dung, ngành nghề, quy mô — nhận định nổi bật.
## 2. Nhu cầu tài chính lặp lại
- Các nhu cầu xuất hiện ở nhiều khách hàng (kèm tên DN minh hoạ).
## 3. Sản phẩm được quan tâm
- Sản phẩm nào được nhắc nhiều, ở phân khúc nào.
## 4. Mức độ hài lòng & đối thủ
- Khách hàng đang dùng ngân hàng nào nhiều nhất; hài lòng/không hài lòng với TCB vì lý do gì; yếu tố chọn/ở/rời TCB lặp lại.
## 5. Khoảng trống & cơ hội
- Nhu cầu chưa ai đáp ứng tốt, cơ hội cross-sell/upsell cụ thể (kèm tên DN).
## 6. Đề xuất hành động
- 3-5 hành động ưu tiên cho đội SME (ngắn gọn, làm được ngay).
Quy tắc: chỉ dựa trên các bản tóm tắt được cung cấp, TUYỆT ĐỐI không bịa; khi nêu insight gắn tên DN làm bằng chứng; nếu dữ liệu quá ít để kết luận thì nói rõ.`;

export async function aggregateSurveyInsights(
  items: { customerName: string; persona: string; objective: string; industry: string; surveyDate: string; summary: string }[],
): Promise<string> {
  const model = await kimiModel();
  const body = items
    .map((s, i) => `### ${i + 1}. ${s.customerName || "(chưa tên)"} — ${s.persona || "?"} / ${s.objective || "?"} — ${s.industry || "?"} — ${s.surveyDate}\n${s.summary.slice(0, 4000)}`)
    .join("\n\n");
  const { text } = await generateText({
    model,
    system: INSIGHTS_SYSTEM,
    prompt: `Có ${items.length} bản tóm tắt khảo sát khách hàng dưới đây. Hãy rút ra insight xuyên suốt theo đúng cấu trúc yêu cầu.\n\n${body.slice(0, 60000)}`,
  });
  return text.trim();
}

export const extractedActionSchema = z.object({
  actions: z.array(
    z.object({
      actionEn: z.string().describe("Tên hành động bằng tiếng Anh, ngắn gọn, kèm tag [Lending]/[Casa]/[FX]... nếu rõ chủ đề"),
      actionVi: z.string().describe("Tên hành động bằng tiếng Việt, tương đương"),
      detailEn: z.string().nullable().describe("Chi tiết tiếng Anh, bullet bằng dấu • nếu nhiều ý"),
      detailVi: z.string().nullable().describe("Chi tiết tiếng Việt, tương đương"),
      pic: z.string().nullable().describe("Người/đội phụ trách"),
      startDate: z.string().nullable().describe("yyyy-mm-dd, null nếu không rõ"),
      endDate: z.string().nullable().describe("yyyy-mm-dd deadline, null nếu không rõ"),
      product: z.string().nullable(),
      goal: z.string().nullable(),
      persona: z.string().nullable(),
      status: z.enum(["Not started", "In progress", "Pending", "Done", "Delayed", "Closed"]),
    }),
  ),
});

export type ExtractedAction = z.infer<typeof extractedActionSchema>["actions"][number];

// ---- Email thread analysis: mail reply (Re: topic) → action mới + cập nhật tiến độ action cũ ----
export const threadAnalysisSchema = z.object({
  newActions: z.array(extractedActionSchema.shape.actions.element).describe("Action MỚI phát sinh từ email này, chưa có trong danh sách hiện tại"),
  updates: z.array(
    z.object({
      actionId: z.number().describe("id của action hiện có được cập nhật"),
      note: z.string().describe("Ghi chú tiến độ ngắn gọn bằng tiếng Việt (1-2 câu), kèm ngày nếu email nêu"),
    }),
  ).describe("Cập nhật tiến độ cho các action hiện có"),
});

export type ThreadAnalysis = z.infer<typeof threadAnalysisSchema>;

export async function analyzeEmailReply(
  emailText: string,
  topic: string,
  existing: { id: number; code: string; action: string; actionVi: string | null; status: string; pic: string | null }[],
  today: string,
): Promise<ThreadAnalysis> {
  const model = await kimiModel();
  const list = existing
    .map((a) => `- id=${a.id} [${a.code}] ${a.actionVi || a.action} (PIC: ${a.pic || "?"}, status: ${a.status})`)
    .join("\n");
  const { object } = await generateObject({
    model,
    schema: threadAnalysisSchema,
    system: `Bạn là trợ lý phân tích email công việc SME Banking. Hôm nay là ${today}.
Email này là REPLY trong chuỗi thư về topic "${topic}". Danh sách action hiện có của topic được cung cấp kèm id.
Nhiệm vụ:
1. UPDATES: nếu email báo tiến độ/kết quả/trễ hạn của một action hiện có (vd "đã gửi proposal", "khách đồng ý", "dời sang tuần sau"), map về đúng actionId và viết ghi chú tiến độ ngắn gọn. KHÔNG map bừa — chỉ map khi email rõ ràng nói về action đó.
2. NEW ACTIONS: nếu email phát sinh việc MỚI chưa có trong danh sách, trích xuất như action mới (đủ actionEn/actionVi, PIC, deadline yyyy-mm-dd nếu có — "tuần sau" tính từ ${today}).
- Không bịa. Email có thể là tiếng Việt hoặc Anh. Trả về mảng rỗng nếu không có gì.`,
    prompt: `DANH SÁCH ACTION HIỆN CÓ CỦA TOPIC:\n${list || "(trống)"}\n\nEMAIL REPLY:\n${emailText.slice(0, 30000)}`,
  });
  return object;
}

export async function extractActions(text: string, today: string): Promise<ExtractedAction[]> {
  try {
    const model = await kimiModel();
    const { object } = await generateObject({
      model,
      schema: extractedActionSchema,
      system: `Bạn là trợ lý trích xuất action items từ biên bản/transcript cuộc họp SME Banking. Hôm nay là ${today}.
Quy tắc:
- Chỉ trích xuất các hành động CỤ THỂ, có thể giao việc (không lấy nhận định chung chung, không lấy mục thuần Information).
- Mỗi action có cả bản tiếng Anh (actionEn, detailEn) và tiếng Việt (actionVi, detailVi) tương đương nhau.
- PIC = người/đội phụ trách nếu văn bản nêu; deadline quy về yyyy-mm-dd (nếu chỉ nói "tuần sau" thì tính từ ${today}; không rõ thì null).
- KHÔNG bịa PIC hay deadline không có trong văn bản.
- Văn bản có thể đến từ speech-to-text: từ viết tắt tiếng Anh đôi khi bị phiên âm theo tiếng Việt (vd "en ti bi" = NTB, "ca sa" = CASA, "em ô ây" = MOA, "ép ích" = FX) — hãy hiểu đúng và dùng từ viết tắt gốc.`,
      prompt: text.slice(0, 60000),
    });
    return object.actions;
  } catch (err) {
    throw classifyAiError(err);
  }
}
