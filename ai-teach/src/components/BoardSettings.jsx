import { useAITeacher } from "@/hooks/useAITeacher";

export const BoardSettings = () => {
  const overlayActive = useAITeacher((state) => state.overlayActive);
  if (overlayActive) return null;

  return null;
};
