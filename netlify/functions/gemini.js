// Netlify Serverless Function: Secure Live Gemini 2.5 Flash Proxy for WishCraft
// Set GEMINI_API_KEY in Netlify Dashboard -> Site configuration -> Environment variables.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Content-Type': 'application/json'
};

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (event.httpMethod === 'GET') {
    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ configured: Boolean(apiKey), model: 'gemini-2.5-flash' })
    };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: CORS_HEADERS, body: JSON.stringify({ error: 'Method not allowed' }) };
  }

  if (!apiKey) {
    return {
      statusCode: 503,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: 'GEMINI_API_KEY is not configured in Netlify Environment Variables.' })
    };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const systemInstruction = String(body.systemInstruction || '').slice(0, 4000);
    const userPrompt = String(body.userPrompt || '').slice(0, 2000);

    if (!userPrompt) {
      return { statusCode: 400, headers: CORS_HEADERS, body: JSON.stringify({ error: 'Missing prompt' }) };
    }

    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction }] } : undefined,
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.85
        }
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return { statusCode: resp.status, headers: CORS_HEADERS, body: JSON.stringify({ error: 'Gemini API error', details: errText.slice(0, 300) }) };
    }

    const payload = await resp.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(rawText);

    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ result: parsed })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: CORS_HEADERS,
      body: JSON.stringify({ error: err.message || 'Server error' })
    };
  }
};
