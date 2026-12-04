import { useEffect } from "react";
import { Navigate, useParams } from "react-router-dom";
import { createSession } from "../app/coach";
import { useOpenSession } from "../app/useOpenSession";
import { TEMPLATE_MAP } from "../data/workouts";

/** Deep link: /#/workouts/push opens that programme as the current session. */
export function WorkoutPreviewPage() {
  const { templateId } = useParams();
  const { open, dialog } = useOpenSession();
  const valid = !!templateId && !!TEMPLATE_MAP[templateId];
  useEffect(() => {
    if (valid) open(createSession(templateId!, "library"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templateId]);
  if (!valid) return <Navigate to="/workouts" replace />;
  return <div className="page">{dialog}</div>;
}
