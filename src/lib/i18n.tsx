import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "vi";

const dict = {
  // Layout / nav
  appName: { en: "SME Workplan", enShort: "SME Workplan", vi: "SME Workplan" },
  navWorkplan: { en: "Workplan", vi: "Workplan" },
  navMeetings: { en: "Meetings & MoM", vi: "Cuộc họp & MoM" },
  navImport: { en: "Import MoM", vi: "Import MoM" },
  navDashboard: { en: "Dashboard", vi: "Tổng quan" },
  tagline: { en: "SME CVP · Weekly view", vi: "SME CVP · Weekly view" },

  // Workplan page
  weeklyWorkplan: { en: "Weekly workplan", vi: "Workplan tuần" },
  actionsCount: { en: "actions", vi: "action" },
  inProgressCount: { en: "in progress", vi: "đang chạy" },
  overdueCount: { en: "overdue", vi: "trễ hạn" },
  shareWorkplan: { en: "Share workplan", vi: "Share workplan" },
  searchPlaceholder: { en: "Search action, PIC, source…", vi: "Tìm action, PIC, source…" },
  all: { en: "All", vi: "Tất cả" },
  allPics: { en: "All PICs", vi: "Tất cả PIC" },
  allProducts: { en: "All products", vi: "Tất cả product" },
  loadError: { en: "Could not load the workplan. Please reload the page.", vi: "Không tải được workplan. Vui lòng tải lại trang." },
  emptyTitle: { en: "No actions yet", vi: "Chưa có action nào" },
  emptyHint: { en: "Record a meeting or import a MoM to extract actions, or add one manually.", vi: "Ghi âm cuộc họp hoặc import MoM để trích xuất action, hoặc thêm thủ công." },
  addAction: { en: "Add action", vi: "Thêm action" },
  actionInfo: { en: "Action info", vi: "Action info" },
  weekUpdate: { en: "Week update", vi: "Update tuần" },
  weekNotePlaceholder: { en: "Progress note for this week…", vi: "Ghi chú tiến độ tuần này…" },
  overdue: { en: "Overdue", vi: "Trễ hạn" },
  general: { en: "General", vi: "Chung" },
  items: { en: "items", vi: "mục" },

  // Dialogs
  editAction: { en: "Edit action", vi: "Sửa action" },
  newAction: { en: "New action", vi: "Thêm action mới" },
  cancel: { en: "Cancel", vi: "Huỷ" },
  save: { en: "Save", vi: "Lưu" },
  saveChanges: { en: "Save changes", vi: "Lưu thay đổi" },
  addToWorkplan: { en: "Add to workplan", vi: "Thêm vào workplan" },
  deleteActionTitle: { en: "Delete this action?", vi: "Xoá action này?" },
  deleteActionDesc: { en: "and all its weekly updates will be permanently deleted.", vi: "và toàn bộ weekly updates của nó sẽ bị xoá vĩnh viễn." },
  delete: { en: "Delete", vi: "Xoá" },
  shareWorkplanTitle: { en: "Share workplan link (read-only)", vi: "Link chia sẻ workplan (chỉ xem)" },
  shareWorkplanDesc: { en: "Anyone with this link can view the workplan read-only, no sign-in needed.", vi: "Bất kỳ ai có link này đều xem được workplan ở chế độ chỉ-đọc, không cần đăng nhập." },
  copy: { en: "Copy", vi: "Copy" },
  copied: { en: "Copied", vi: "Đã copy" },

  // Action form
  fAction: { en: "Action (EN) *", vi: "Action (EN) *" },
  fActionVi: { en: "Action (VI)", vi: "Action (VI)" },
  fDetail: { en: "Detail (EN)", vi: "Detail (EN)" },
  fDetailVi: { en: "Detail (VI)", vi: "Detail (VI)" },
  fSource: { en: "Source (meeting / group)", vi: "Source (nhóm / cuộc họp)" },
  fCode: { en: "Code (blank = auto)", vi: "Code (để trống = tự sinh)" },
  fStart: { en: "Start", vi: "Start" },
  fEnd: { en: "End date", vi: "End date" },
  fPic: { en: "PIC", vi: "PIC" },
  fStatus: { en: "Status", vi: "Status" },
  fProduct: { en: "Product", vi: "Product" },
  fGoal: { en: "Goal", vi: "Goal" },
  fPersona: { en: "Persona", vi: "Persona" },
  fLink: { en: "Link", vi: "Link" },
  fSection: { en: "Section", vi: "Section" },

  // Sections
  addSection: { en: "Add section", vi: "Thêm section" },
  renameSection: { en: "Rename section", vi: "Đổi tên section" },
  deleteSectionTitle: { en: "Delete this section?", vi: "Xoá section này?" },
  deleteSectionDesc: { en: "Actions inside will move to the first remaining section.", vi: "Các action bên trong sẽ chuyển về section đầu tiên còn lại." },
  sectionNamePlaceholder: { en: "e.g. SME Strategy", vi: "VD: SME Strategy" },

  // Meetings
  meetingsTitle: { en: "Meetings & MoM", vi: "Cuộc họp & MoM" },
  meetingsSubtitle: { en: "Record → transcript → AI writes bilingual minutes (MoM) → extract actions to the workplan", vi: "Ghi âm → transcript → AI viết biên bản (MoM) song ngữ → trích xuất action vào workplan" },
  newMeeting: { en: "New meeting", vi: "Cuộc họp mới" },
  noMeetings: { en: "No meetings yet", vi: "Chưa có cuộc họp nào" },
  noMeetingsHint: { en: "Create a meeting to start recording and generating the MoM.", vi: "Tạo cuộc họp mới để bắt đầu ghi âm và tạo MoM." },
  createMeeting: { en: "Create & start", vi: "Tạo & bắt đầu" },
  meetingName: { en: "Meeting name *", vi: "Tên cuộc họp *" },
  meetingDate: { en: "Meeting date", vi: "Ngày họp" },
  recLang: { en: "Recognition language", vi: "Ngôn ngữ ghi âm" },
  hasMom: { en: "MoM ready", vi: "Đã có MoM" },
  hasTranscript: { en: "Transcript ready, no MoM yet", vi: "Có transcript, chưa tạo MoM" },
  notRecorded: { en: "Not recorded", vi: "Chưa ghi âm" },
  recorderTitle: { en: "Meeting recording (speech-to-text)", vi: "Ghi âm cuộc họp (speech-to-text)" },
  recVi: { en: "Recognize: Vietnamese", vi: "Nhận diện: Tiếng Việt" },
  recEn: { en: "Recognize: English", vi: "Nhận diện: English" },
  startRec: { en: "Start recording", vi: "Bắt đầu ghi âm" },
  stopRec: { en: "Stop", vi: "Dừng ghi" },
  recording: { en: "Recording — speak near the mic", vi: "Đang ghi — nói gần micro" },
  aiFixing: { en: "AI correcting transcript by context…", vi: "AI đang sửa transcript theo ngữ cảnh…" },
  speechUnsupported: { en: "This browser does not support Speech Recognition. Please use Chrome / Edge to record, or paste an existing transcript below.", vi: "Trình duyệt này không hỗ trợ Speech Recognition. Hãy dùng Chrome / Edge để ghi âm trực tiếp, hoặc dán transcript có sẵn vào ô bên dưới." },
  micDenied: { en: "Microphone access was blocked — allow mic permission in the address bar and retry.", vi: "Bạn đã chặn quyền micro — hãy cho phép micro trên thanh địa chỉ rồi thử lại." },
  micLowWarn: { en: "Mic signal is very weak — move closer to the mic or speak louder, otherwise content will be missed.", vi: "Tín hiệu mic đang rất yếu — hãy đến gần mic hoặc nói to hơn, nếu không nội dung sẽ bị bỏ sót." },
  notesTitle: { en: "Your notes during the meeting", vi: "Ghi chú của bạn trong cuộc họp" },
  notesHint: { en: "Jot key points, names, deadlines here. The AI treats these notes as the most reliable source when writing the MoM — even if the recording misses parts.", vi: "Ghi nhanh ý chính, tên người, deadline vào đây. AI coi ghi chú này là nguồn đáng tin nhất khi viết MoM — kể cả khi phần ghi âm bị sót." },
  notesPlaceholder: { en: "e.g. NTB target +15% Q1 — Mr. Long owns — deadline 15/12…", vi: "vd: NTB mục tiêu +15% Q1 — anh Long phụ trách — deadline 15/12…" },
  transcript: { en: "Transcript", vi: "Transcript" },
  saveTranscript: { en: "Save", vi: "Lưu" },
  transcriptPlaceholder: { en: "The transcript will appear here as you record, or paste an existing one…", vi: "Transcript sẽ hiện ở đây khi bạn ghi âm, hoặc dán transcript có sẵn vào đây…" },
  generateMom: { en: "Generate MoM (bilingual)", vi: "Tạo MoM (song ngữ)" },
  momTitle: { en: "Minutes of Meeting (MoM)", vi: "Biên bản cuộc họp (MoM)" },
  momEmpty: { en: "No MoM yet. After recording, press Generate MoM and AI will draft bilingual minutes.", vi: "Chưa có MoM. Ghi âm xong bấm Tạo MoM để AI viết biên bản song ngữ." },
  momWriting: { en: "AI is drafting the minutes…", vi: "AI đang viết biên bản…" },
  extractActions: { en: "Extract actions from this meeting", vi: "Trích xuất action từ cuộc họp này" },
  shareMom: { en: "Share MoM", vi: "Share MoM" },
  shareMomTitle: { en: "Share MoM link (read-only)", vi: "Link chia sẻ MoM (chỉ xem)" },
  deleteMeetingTitle: { en: "Delete this meeting?", vi: "Xoá cuộc họp này?" },
  deleteMeetingDesc: { en: "Transcript and MoM will be permanently deleted. Actions already added to the workplan are kept.", vi: "Transcript và MoM sẽ bị xoá vĩnh viễn. Các action đã thêm vào workplan vẫn được giữ." },
  backToList: { en: "Back to meetings", vi: "Về danh sách" },
  meetingNotFound: { en: "Meeting not found.", vi: "Không tìm thấy cuộc họp." },
  downloadMom: { en: "Download MoM", vi: "Tải MoM" },

  // Action review
  reviewTitle: { en: "actions extracted — review & tick before adding to the workplan", vi: "action được trích xuất — kiểm tra & tick chọn trước khi thêm vào workplan" },
  selectAll: { en: "Select all", vi: "Chọn tất cả" },
  confirmAdd: { en: "Add", vi: "Thêm" },
  confirmAddSuffix: { en: "actions to workplan", vi: "action vào workplan" },
  deadline: { en: "Deadline", vi: "Deadline" },
  noDeadline: { en: "no deadline", vi: "chưa có deadline" },

  // Import
  importTitle: { en: "Import an existing MoM", vi: "Import MoM có sẵn" },
  importSubtitle: { en: "Copy-paste or upload minutes (.txt / .md / .docx) → AI extracts actions → you review & confirm → added to the workplan.", vi: "Copy-paste hoặc upload biên bản (.txt / .md / .docx) → AI trích xuất action → bạn review & confirm → thêm vào workplan." },
  importSource: { en: "Group / source for these actions", vi: "Nhóm / Source cho các action" },
  importSourceHint: { en: "For emails (.eml) the subject (without Re:/Fwd:) is auto-detected — if it matches an existing topic, the AI will add new actions AND update progress.", vi: "Với email (.eml), subject (bỏ Re:/Fwd:) được tự nhận — nếu khớp topic đã có, AI sẽ thêm action mới VÀ cập nhật tiến độ." },
  emailDetected: { en: "Email detected — subject used as topic; replies (Re:) are matched to existing topics.", vi: "Đã nhận diện email — subject làm topic; mail reply (Re:) sẽ được nối vào topic đã có." },
  threadOf: { en: "Thread matched — belongs to topic", vi: "Đã nhận diện thread — thuộc topic" },
  progressUpdates: { en: "Progress updates from this email", vi: "Cập nhật tiến độ từ email này" },
  progressUpdatesHint: { en: "Applied to this week's cell of each action when you confirm.", vi: "Sẽ được ghi vào ô tuần này của từng action khi bạn xác nhận." },
  tThreadMatched: { en: "Reply detected — matched to existing topic", vi: "Phát hiện mail reply — đã nối vào topic có sẵn" },
  tUpdatedN: { en: "progress updates applied", vi: "cập nhật tiến độ đã ghi" },
  confirm: { en: "Confirm", vi: "Xác nhận" },
  uploadFile: { en: "Upload MoM file", vi: "Upload file MoM" },
  importPlaceholder: { en: "Paste the MoM content here…", vi: "Dán nội dung MoM vào đây…" },
  extractWithAi: { en: "Extract actions with AI", vi: "Trích xuất action bằng AI" },

  // Dashboard
  dashTitle: { en: "Executive dashboard", vi: "Tổng quan giám đốc" },
  dashSubtitle: { en: "Overall status across PS SME, PS CEO and Ad-hoc workstreams", vi: "Tình hình chung các luồng PS SME, PS CEO và Ad-hoc" },
  kpiTotal: { en: "Total actions", vi: "Tổng action" },
  kpiDone: { en: "Done", vi: "Hoàn thành" },
  kpiOverdue: { en: "Overdue", vi: "Trễ hạn" },
  kpiDueWeek: { en: "Due this week", vi: "Đến hạn tuần này" },
  chartBySection: { en: "Open actions by section", vi: "Action đang mở theo section" },
  chartByStatus: { en: "Status breakdown", vi: "Phân bổ trạng thái" },
  workloadTitle: { en: "Workload by PIC", vi: "Workload theo PIC" },
  thPic: { en: "PIC", vi: "PIC" },
  thOpen: { en: "Open", vi: "Đang mở" },
  thOverdue: { en: "Overdue", vi: "Trễ hạn" },
  thDoneRate: { en: "% done", vi: "% xong" },
  briefTitle: { en: "Weekly brief", vi: "Báo cáo tuần" },
  // Action detail panel
  edit: { en: "Edit", vi: "Sửa" },
  attachedLink: { en: "Attached link", vi: "Link đính kèm" },
  attachments: { en: "Attachments", vi: "File đính kèm" },
  uploadFile2: { en: "Upload file", vi: "Tải file lên" },
  noAttachments: { en: "No files attached yet.", vi: "Chưa có file đính kèm." },
  progressHistory: { en: "Progress timeline", vi: "Dòng tiến độ" },
  noProgress: { en: "No weekly updates yet.", vi: "Chưa có cập nhật tiến độ." },
  tFileUploaded: { en: "File uploaded", vi: "Đã tải file lên" },
  tFileUploadFail: { en: "File upload failed", vi: "Tải file thất bại" },
  tFileDeleted: { en: "File deleted", vi: "Đã xoá file" },
  tFileDeleteFail: { en: "Delete failed", vi: "Xoá file thất bại" },
  openDetail: { en: "Open detail", vi: "Mở chi tiết" },
  moveUp: { en: "Move up", vi: "Chuyển lên" },
  moveDown: { en: "Move down", vi: "Chuyển xuống" },
  // Surveys
  navSurveys: { en: "Customer surveys", vi: "Khảo sát KH" },
  surveysTitle: { en: "Customer surveys", vi: "Khảo sát khách hàng" },
  surveysSubtitle: { en: "Record the conversation → AI summarizes by template → grouped by customer persona & objective.", vi: "Ghi âm trao đổi → AI tóm tắt theo template → nhóm theo Chân dung KH & mục tiêu." },
  newSurvey: { en: "New survey", vi: "Phiếu khảo sát mới" },
  noSurveys: { en: "No surveys yet.", vi: "Chưa có phiếu khảo sát nào." },
  noSurveysHint: { en: "Create one to start recording and summarizing.", vi: "Tạo phiếu để bắt đầu ghi âm và tóm tắt." },
  surveysCount: { en: "surveys", vi: "phiếu" },
  noPersona: { en: "Uncategorized", vi: "Chưa phân loại" },
  noObjective: { en: "No objective", vi: "Chưa có mục tiêu" },
  unnamedCustomer: { en: "Unnamed customer", vi: "Khách hàng chưa tên" },
  summarized: { en: "Summarized", vi: "Đã tóm tắt" },
  notSummarized: { en: "Not yet", vi: "Chưa tóm tắt" },
  svCustomerName: { en: "Customer / company name", vi: "Tên KH / DN" },
  svIndustry: { en: "Industry", vi: "Ngành nghề" },
  svPersona: { en: "Customer persona", vi: "Chân dung KH" },
  svObjective: { en: "Objective", vi: "Mục tiêu" },
  surveyNotFound: { en: "Survey not found.", vi: "Không tìm thấy phiếu khảo sát." },
  backToSurveys: { en: "Back to surveys", vi: "Về danh sách" },
  templateTitle: { en: "Survey template (flexible)", vi: "Template câu hỏi (linh hoạt)" },
  templateHint: { en: "Edit freely — the AI uses this as a loose guide, not a strict checklist.", vi: "Sửa tự do — AI chỉ coi đây là khung gợi ý, không bắt buộc sát từng câu." },
  summarizeSurvey: { en: "Summarize survey", vi: "Tóm tắt khảo sát" },
  surveySummary: { en: "Survey summary", vi: "Kết quả tóm tắt" },
  summarizing: { en: "AI is summarizing…", vi: "AI đang tóm tắt…" },
  noSummary: { en: "No summary yet. Record / take notes, then press Summarize.", vi: "Chưa có tóm tắt. Ghi âm / ghi chú rồi bấm Tóm tắt." },
  tSummaryReady: { en: "Survey summarized", vi: "Đã tóm tắt xong" },
  tSurveyCreated: { en: "Survey created", vi: "Đã tạo phiếu khảo sát" },
  tSurveyDeleted: { en: "Survey deleted", vi: "Đã xoá phiếu khảo sát" },
  deleteSurveyTitle: { en: "Delete this survey?", vi: "Xoá phiếu khảo sát này?" },
  deleteSurveyDesc: { en: "Transcript, notes and summary will be permanently deleted.", vi: "Transcript, ghi chú và bản tóm tắt sẽ bị xoá vĩnh viễn." },
  viewGrouped: { en: "By persona", vi: "Theo chân dung" },
  viewAll: { en: "All surveys", vi: "Tất cả" },
  manageObjectives: { en: "Objectives", vi: "Mục tiêu PV" },
  manageObjectivesDesc: { en: "Preset interview objectives — suggested when creating a survey. Deleting one does not affect existing surveys.", vi: "Danh mục mục tiêu phỏng vấn — gợi ý sẵn khi tạo khảo sát. Xoá không ảnh hưởng khảo sát đã có." },
  objectivePlaceholder: { en: "e.g. BO-Biz, Chân dung IMEX…", vi: "vd BO-Biz, Chân dung IMEX…" },
  addObjective: { en: "Add", vi: "Thêm" },
  noObjectives: { en: "No preset objectives yet.", vi: "Chưa có mục tiêu nào." },
  viewInsights: { en: "Insights", vi: "Insights" },
  insightsTitle: { en: "Customer insights dashboard", vi: "Dashboard insight khách hàng" },
  insightsHint: { en: "AI reads all summarized surveys and finds cross-customer patterns.", vi: "AI đọc tất cả phiếu đã tóm tắt và rút ra insight xuyên suốt." },
  generateInsights: { en: "Generate insights", vi: "Tạo insights" },
  generatingInsights: { en: "AI is analyzing all surveys…", vi: "AI đang phân tích tất cả khảo sát…" },
  noInsightsYet: { en: "No insights yet. Summarize some surveys first, then press Generate.", vi: "Chưa có insights. Hãy tóm tắt vài phiếu khảo sát rồi bấm Tạo insights." },
  statSurveys: { en: "surveys", vi: "phiếu khảo sát" },
  statSummarized: { en: "summarized", vi: "đã tóm tắt" },
  statPersonas: { en: "personas", vi: "chân dung" },
  statIndustries: { en: "industries", vi: "ngành nghề" },
  byPersona: { en: "By persona", vi: "Theo chân dung" },
  byObjective: { en: "By objective", vi: "Theo mục tiêu" },
  byIndustry: { en: "By industry", vi: "Theo ngành" },
  aiInsights: { en: "AI cross-survey insights", vi: "Insight xuyên suốt (AI)" },
  tInsightReady: { en: "Insights ready", vi: "Đã tạo insights" },
  tInsightFail: { en: "Could not generate insights", vi: "Không tạo được insights" },
  translatingContent: { en: "Translating to English…", vi: "Đang dịch sang tiếng Việt…" },
  autoTranslated: { en: "Auto-translated from Vietnamese", vi: "Đã dịch tự động từ tiếng Anh" },
  odTitle: { en: "OneDrive sync", vi: "Đồng bộ OneDrive" },
  odDesc: { en: "Save your notes, transcripts, MoMs and survey summaries to a \"SME Workplan\" folder in your own OneDrive — as readable .md files.", vi: "Lưu ghi chú, transcript, biên bản và tóm tắt khảo sát vào thư mục \"SME Workplan\" trên chính OneDrive của bạn — dạng file .md mở đọc được ngay." },
  odClientId: { en: "Azure App Client ID", vi: "Client ID (Azure app)" },
  odClientIdHint: { en: "One-time setup: register an app in Azure Portal (see guide) — Files.ReadWrite permission, your own account only.", vi: "Chỉ cần làm 1 lần: đăng ký app trên Azure Portal (xem file hướng dẫn) — quyền Files.ReadWrite, chỉ truy cập tài khoản của bạn." },
  odConnect: { en: "Connect OneDrive", vi: "Kết nối OneDrive" },
  odConnecting: { en: "Connecting to OneDrive…", vi: "Đang kết nối OneDrive…" },
  odConnected: { en: "OneDrive connected — files will sync to your \"SME Workplan\" folder.", vi: "Đã kết nối OneDrive — file sẽ đồng bộ vào thư mục \"SME Workplan\"." },
  odConnectedShort: { en: "OneDrive: connected", vi: "OneDrive: đã kết nối" },
  odConnectShort: { en: "OneDrive sync", vi: "Đồng bộ OneDrive" },
  odDisconnect: { en: "Disconnect", vi: "Ngắt kết nối" },
  odDisconnected: { en: "OneDrive disconnected", vi: "Đã ngắt OneDrive" },
  odAutoSync: { en: "Auto-sync when I save notes / transcripts / summaries", vi: "Tự đồng bộ khi tôi lưu ghi chú / transcript / tóm tắt" },
  odAutoSyncHint: { en: "Synced files overwrite previous versions of the same survey / meeting.", vi: "File đồng bộ sẽ ghi đè bản cũ của cùng khảo sát / cuộc họp." },
  odFail: { en: "OneDrive connection failed", vi: "Kết nối OneDrive thất bại" },
  briefDone: { en: "Completed recently", vi: "Đã hoàn thành" },
  briefOverdue: { en: "Overdue — needs attention", vi: "Trễ hạn — cần xử lý" },
  briefUpcoming: { en: "Due in the next 7 days", vi: "Đến hạn 7 ngày tới" },
  shareBrief: { en: "Share brief", vi: "Share báo cáo" },
  noItems: { en: "Nothing here.", vi: "Không có mục nào." },

  // Share page
  sharedView: { en: "Shared view · read-only", vi: "Chế độ xem được chia sẻ · chỉ đọc" },
  linkInvalid: { en: "This link is invalid or has expired", vi: "Link không hợp lệ hoặc đã hết hạn" },
  linkInvalidHint: { en: "Please ask the owner for a new link.", vi: "Hãy xin lại link mới từ người chia sẻ." },
  noMom: { en: "This meeting has no minutes yet.", vi: "Cuộc họp này chưa có biên bản." },

  // Toasts
  tSaved: { en: "Saved", vi: "Đã lưu" },
  tActionSaved: { en: "Action saved", vi: "Đã lưu action" },
  tActionAdded: { en: "Action added to workplan", vi: "Đã thêm action vào workplan" },
  tActionDeleted: { en: "Action deleted", vi: "Đã xoá action" },
  tNoteSaved: { en: "Week update saved", vi: "Đã lưu update tuần" },
  tMeetingCreated: { en: "Meeting created", vi: "Đã tạo cuộc họp" },
  tMeetingDeleted: { en: "Meeting deleted", vi: "Đã xoá cuộc họp" },
  tMomReady: { en: "Bilingual MoM generated", vi: "Đã tạo MoM song ngữ" },
  tTranscriptSaved: { en: "Transcript saved", vi: "Đã lưu transcript" },
  tShareFail: { en: "Could not create the share link", vi: "Không tạo được link chia sẻ" },
  tBulkFail: { en: "Could not add actions", vi: "Không thêm được actions" },
  tNoActions: { en: "No action found in the content", vi: "Không tìm thấy action nào trong nội dung" },
  tExtracted: { en: "actions extracted — review below", vi: "action được trích xuất — hãy review bên dưới" },
  tAddedN: { en: "actions added to workplan", vi: "action đã thêm vào workplan" },
  tAiBusy: { en: "AI is busy or temporarily unavailable — retry in a few seconds.", vi: "AI đang bận hoặc lỗi tạm thời — thử lại sau ít giây." },
  tAiQuota: { en: "The site's AI quota is exhausted — please top up in Kimi admin and retry.", vi: "Hết quota AI của site — vui lòng nạp thêm ở trang quản trị Kimi rồi thử lại." },
  tAiConfig: { en: "AI is not provisioned for this site — publish/reopen the site once and retry.", vi: "AI chưa được cấu hình cho site — hãy publish/reopen site một lần rồi thử lại." },
  tFileOk: { en: "File loaded", vi: "Đã đọc file" },
  tFileFail: { en: "Could not read the file — supported: .txt, .md, .docx", vi: "Không đọc được file — hỗ trợ .txt, .md, .docx" },
  tSectionAdded: { en: "Section added", vi: "Đã thêm section" },
  tSectionRenamed: { en: "Section renamed", vi: "Đã đổi tên section" },
  tSectionDeleted: { en: "Section deleted", vi: "Đã xoá section" },
} as const;

export type DictKey = keyof typeof dict;

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey) => string;
}

const Ctx = createContext<LangCtx>({ lang: "en", setLang: () => {}, t: (k) => dict[k].en });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return (localStorage.getItem("swm-lang") as Lang) || "en";
    } catch {
      return "en";
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("swm-lang", lang);
    } catch {
      /* noop */
    }
    document.documentElement.lang = lang === "vi" ? "vi" : "en";
  }, [lang]);
  const setLang = (l: Lang) => setLangState(l);
  const t = (k: DictKey) => dict[k][lang] ?? dict[k].en;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx);
}

/** Chọn bản dịch của nội dung action theo ngôn ngữ UI, fallback về trường gốc. */
export function pickLang(lang: Lang, base: string | null, vi: string | null, en: string | null): string {
  if (lang === "vi") return (vi ?? base ?? en ?? "") || "";
  return (en ?? base ?? vi ?? "") || "";
}
