import connectToDatabase from '@/lib/mongodb';
import Session from '@/models/Session';
import Parameter from '@/models/Parameter';

export async function POST(req) {
  try {
    await connectToDatabase();
    const { sessionId, teacher } = await req.json();
    
    let session = await Session.findOne({ sessionId });
    
    if (!session) {
      session = new Session({
        sessionId,
        teacher,
        messages: []
      });
      await session.save();
    }

    await Parameter.findOneAndUpdate(
      { sessionId },
      { $setOnInsert: { sessionId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    
    return Response.json({ session });
  } catch (error) {
    console.error('Session creation error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}

export async function GET(req) {
  try {
    await connectToDatabase();
    const url = new URL(req.url);
    const sessionId = url.searchParams.get('sessionId');
    
    if (!sessionId) {
      return Response.json({ error: 'Session ID is required' }, { status: 400 });
    }
    
    const session = await Session.findOne({ sessionId });
    
    if (!session) {
      return Response.json({ error: 'Session not found' }, { status: 404 });
    }
    
    return Response.json({ session });
  } catch (error) {
    console.error('Session fetch error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}