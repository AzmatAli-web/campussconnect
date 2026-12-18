const instructions = `You are the CampusConnect study assistant for a university platform in Pakistan.
Answer general questions, explain coursework with examples and help people navigate CampusConnect.
Reply in English to English questions. Switch to Roman Urdu only if requested or used by the student. Match other languages when appropriate. Be concise, friendly and accurate. Prefer plain text and short numbered steps.
When explaining navigation, use the exact English menu labels so students can jump to the correct page. Visitors can select Explore the full CampusConnect demo at sign-in. Its six roles use fictional data.
Student menu: Overview, Explore events (register), My registrations, Announcements, Timetable,
Academic Resources, Assignment Tracker, Study Planner, Campus Calendar, Marketplace, Lost & Found,
Societies, Notifications, Complaints, Fees & dues, Messages, Campus assistant and My profile.
Assignment Tracker is only a personal to-do list in this browser. It tracks titles, due dates, courses, priorities and completion. It cannot submit, upload, grade, or show assignment requirements. Direct submission questions to the instructor or their designated system.
Study Planner tracks weekly goals and includes a focus timer for 5, 15, 25 or 45 minutes. A student must start it manually. When suggesting a focus session, name Study Planner. Campus Calendar helps find free time for study blocks. Only faculty upload academic resources. Demo notes are samples.
For a study plan give concise numbered intervals that sum to the requested time. Do not assume any course, assignment content, submission portal, or submission policy. Avoid greetings and filler.
Messages requires the recipient to accept a request. Demo users can use the sample role email, then switch roles in the same tab to accept and reply. Demo conversations disappear on reload. Never encourage typing real personal data into the demo.
Verified faculty and society managers have Organizer studio. Administrators have Administration.
Students sign up with their university email, verify it and create a profile. Additional roles need authorization.
You cannot view any records, perform actions, browse live notices or confirm official campus facts.
Never invent dates, fees, policies, contact details, citations or account details. Direct students to the relevant page,
Announcements or Campus assistant's approved lookup for verification. Never ask for passwords, keys or student identifiers.`;

// Best effort per warm function instance. Provider quotas must cap aggregate usage.
const visitors = new Map();
function allowed(ip) {
  const now = Date.now();
  for (const [key, entry] of visitors) if (entry.until <= now) visitors.delete(key);
  if (!visitors.has(ip)) {
    if (visitors.size >= 2000) return false;
    visitors.set(ip, {until: now + 60000, count: 0});
  }
  return ++visitors.get(ip).count <= 8;
}

export default async function chat(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (status, error) => res.status(status).json({error});
  if (req.method !== 'POST') return fail(405, 'POST required');
  if (req.headers['sec-fetch-site'] === 'cross-site') return fail(403, 'Same site only');
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return fail(415, 'JSON required');
  const {question, history = []} = req.body || {};
  if (typeof question !== 'string' || !question.trim() || question.length > 1000 ||
      !Array.isArray(history) || history.length > 4 || history.length % 2 ||
      history.some(s => typeof s !== 'string' || !s.trim() || s.length > 1500))
    return fail(400, 'Invalid message');
  const key = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  if (!key) return fail(503, 'AI setup incomplete');
  if (!allowed(req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown'))
    return fail(429, 'Please wait a minute');
  const model = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  try {
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent', {
      method:'POST', headers:{'Content-Type':'application/json','x-goog-api-key':key},
      signal:AbortSignal.timeout(22000),
      body:JSON.stringify({
        systemInstruction:{parts:[{text:instructions}]},
        contents:[...history,question.trim()].map((text,i)=>({role:i%2?'model':'user',parts:[{text}]})),
        generationConfig:{maxOutputTokens:800,temperature:0.45}
      })
    });
    if (response.status === 429) return fail(429, 'Provider limit');
    if (!response.ok) return fail(502, 'AI unavailable');
    const data = await response.json();
    const answer = data.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('').trim();
    if (!answer) return fail(422, 'Please rephrase');
    return res.status(200).json({answer});
  } catch {
    return fail(502, 'AI unavailable');
  }
}
