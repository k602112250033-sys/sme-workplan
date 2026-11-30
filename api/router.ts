import { createRouter, publicQuery } from "./middleware";
import { workplanRouter, meetingRouter, aiRouter, shareRouter, sectionRouter, attachmentRouter, surveyRouter, surveyObjectiveRouter } from "./featureRouters";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  workplan: workplanRouter,
  meeting: meetingRouter,
  ai: aiRouter,
  share: shareRouter,
  section: sectionRouter,
  attachment: attachmentRouter,
  survey: surveyRouter,
  surveyObjective: surveyObjectiveRouter,
});

export type AppRouter = typeof appRouter;
