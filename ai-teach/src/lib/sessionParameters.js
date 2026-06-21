import Parameter from "@/models/Parameter";

const CACHE_TTL_MS = 30 * 1000; // 30 seconds
const parameterCache = new Map();

const sanitizeParameter = (parameter) => {
  if (!parameter) {
    return null;
  }

  const clone = { ...parameter };
  delete clone._id;
  delete clone.__v;
  return clone;
};

export const getSessionParameters = async (sessionId) => {
  if (!sessionId) {
    return null;
  }

  const cached = parameterCache.get(sessionId);
  const now = Date.now();

  if (cached && now - cached.cachedAt < CACHE_TTL_MS) {
    return cached.data;
  }

  const parameterDoc = await Parameter.findOne({ sessionId }).lean();
  const sanitized = sanitizeParameter(parameterDoc);

  parameterCache.set(sessionId, {
    data: sanitized,
    cachedAt: now,
    revision: parameterDoc?.updatedAt ? new Date(parameterDoc.updatedAt).getTime() : null,
  });

  return sanitized;
};

export const invalidateSessionParameters = (sessionId) => {
  if (!sessionId) {
    return;
  }
  parameterCache.delete(sessionId);
};
