import connectToDatabase from "@/lib/mongodb";
import Parameter from "@/models/Parameter";
import { invalidateSessionParameters } from "@/lib/sessionParameters";

const ALLOWED_FIELDS = new Set([
  "bloodPressure",
  "oxygenLevel",
  "heartRate",
  "height",
  "weight",
  "ecgStatus",
  "glucoseLevel",
  "age",
  "gender",
]);

const serializeParameter = (parameter) => {
  if (!parameter) {
    return null;
  }

  const json = parameter.toObject ? parameter.toObject() : parameter;
  const { _id, __v, ...rest } = json;
  return rest;
};

export async function GET(req) {
  try {
    await connectToDatabase();

    const url = new URL(req.url);
    const sessionId = url.searchParams.get("sessionId");

    if (!sessionId) {
      return Response.json({ error: "Session ID is required" }, { status: 400 });
    }

    const parameter = await Parameter.findOne({ sessionId });

    if (!parameter) {
      return Response.json({ parameter: null }, { status: 200 });
    }

    return Response.json({ parameter: serializeParameter(parameter) });
  } catch (error) {
    console.error("Parameter fetch error:", error);
    return Response.json({ error: "Failed to load parameters" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    await connectToDatabase();
    const payload = await req.json();
    const { sessionId, ...updates } = payload || {};

    if (!sessionId) {
      return Response.json({ error: "Session ID is required" }, { status: 400 });
    }

    const filteredUpdates = Object.entries(updates).reduce((acc, [key, value]) => {
      if (ALLOWED_FIELDS.has(key)) {
        acc[key] = value;
      }
      return acc;
    }, {});

    if (Object.keys(filteredUpdates).length === 0) {
      return Response.json({ error: "No valid fields provided" }, { status: 400 });
    }

    const parameter = await Parameter.findOneAndUpdate(
      { sessionId },
      { $set: filteredUpdates },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    invalidateSessionParameters(sessionId);

    return Response.json({ parameter: serializeParameter(parameter) });
  } catch (error) {
    console.error("Parameter update error:", error);
    return Response.json({ error: "Failed to update parameters" }, { status: 500 });
  }
}
