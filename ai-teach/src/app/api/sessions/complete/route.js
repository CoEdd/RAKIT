import connectToDatabase from "@/lib/mongodb";
import Session from "@/models/Session";
import QRCode from "qrcode";

/**
 * Complete a session and generate appointment QR code
 * POST /api/sessions/complete
 */
export async function POST(req) {
  try {
    const { sessionId } = await req.json();

    if (!sessionId) {
      return Response.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    // Connect to database
    await connectToDatabase();

    // Find the session
    const session = await Session.findOne({ sessionId });

    if (!session) {
      return Response.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    // Check if already completed
    if (session.completed) {
      return Response.json({
        message: "Session already completed",
        completed: true,
        completedAt: session.completedAt,
        qrCodeUrl: session.appointmentQRCode,
        diagnosticSummary: session.diagnosticSummary,
        appointmentUrl: `https://rakit-dashboard.vercel.app/report?session=${sessionId}`,
      });
    }

    // Generate end-of-session diagnostic summary
    // Only generate if there's meaningful conversation and health data
    let diagnosticSummary = null;
    
    const hasConversation = session.messages && session.messages.length >= 4; // At least 2 exchanges
    const hasHealthData = session.medicalSummary || session.symptomSummary;
    
    if (hasConversation && hasHealthData) {
      try {
        console.log(`🔍 Generating diagnostic summary for session ${sessionId}...`);
        const diagnosticRes = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/ai/diagnostic-summary`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });

        if (diagnosticRes.ok) {
          const diagnosticData = await diagnosticRes.json();
          diagnosticSummary = diagnosticData.diagnosticSummary;
          console.log(`✅ Diagnostic summary generated successfully`);
        } else {
          console.warn(`⚠️ Failed to generate diagnostic summary: ${diagnosticRes.status}`);
        }
      } catch (diagnosticError) {
        console.error("Error generating diagnostic summary:", diagnosticError);
        // Continue with session completion even if diagnostic summary fails
      }
    } else {
      console.log(`⏭️ Skipping diagnostic summary - insufficient data (conversation: ${hasConversation}, healthData: ${hasHealthData})`);
    }

    // Generate appointment booking URL
    const appointmentUrl = `https://rakit-dashboard.vercel.app/report?session=${sessionId}`;

    // Generate QR code as data URL
    const qrCodeDataUrl = await QRCode.toDataURL(appointmentUrl, {
      errorCorrectionLevel: "H",
      type: "image/png",
      quality: 0.95,
      margin: 2,
      width: 300,
      color: {
        dark: "#000000",
        light: "#FFFFFF",
      },
    });

    // Mark session as completed
    session.completed = true;
    session.completedAt = new Date();
    session.appointmentQRCode = qrCodeDataUrl;
    session.updatedAt = new Date();

    await session.save();

    console.log(`✅ Session ${sessionId} completed successfully`);

    return Response.json({
      message: "Session completed successfully",
      completed: true,
      completedAt: session.completedAt,
      qrCodeUrl: qrCodeDataUrl,
      appointmentUrl,
      diagnosticSummary: session.diagnosticSummary,
      sessionData: {
        medicalSummary: session.medicalSummary,
        symptomSummary: session.symptomSummary,
        diagnosticSummary: session.diagnosticSummary,
        knowledgeSummary: session.knowledgeSummary,
        messageCount: session.messages.length,
      },
    });
  } catch (error) {
    console.error("Session completion error:", error);
    return Response.json(
      { error: "Failed to complete session", details: error.message },
      { status: 500 }
    );
  }
}

/**
 * Get session completion status
 * GET /api/sessions/complete?sessionId=xxx
 */
export async function GET(req) {
  try {
    const url = new URL(req.url);
    const sessionId = url.searchParams.get("sessionId");

    if (!sessionId) {
      return Response.json(
        { error: "sessionId is required" },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const session = await Session.findOne({ sessionId });

    if (!session) {
      return Response.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    return Response.json({
      sessionId: session.sessionId,
      completed: session.completed || false,
      completedAt: session.completedAt,
      appointmentQRCode: session.appointmentQRCode,
      appointmentUrl: session.completed
        ? `https://rakit-dashboard.vercel.app/report?session=${sessionId}`
        : null,
    });
  } catch (error) {
    console.error("Session status check error:", error);
    return Response.json(
      { error: "Failed to check session status", details: error.message },
      { status: 500 }
    );
  }
}
