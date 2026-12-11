const BACKEND_ENDPOINT =
  process.env.ATTENDANCE_BACKEND_URL ||
  "https://script.google.com/macros/s/AKfycbyeq889-13xRACv6m2J6IlPKC1AEEhliqOFhR_z7VPU-YbX7fpVKNFUihAZgu3FFdkswQ/exec";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Credentials", true);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  try {
    const targetUrl = new URL(BACKEND_ENDPOINT);
    const query = req.query || {};
    Object.keys(query).forEach((key) => {
      if (query[key] !== undefined && query[key] !== null) {
        targetUrl.searchParams.set(key, String(query[key]));
      }
    });

    const upstream = await fetch(targetUrl.toString(), {
      method: "GET",
      redirect: "follow",
      headers: { Accept: "application/json" }
    });

    const text = await upstream.text();
    try {
      const json = JSON.parse(text);
      return res.status(200).json(json);
    } catch {
      return res.status(502).json({
        status: "error",
        message: "Attendance service returned an unexpected response."
      });
    }
  } catch (err) {
    return res.status(500).json({
      status: "error",
      message: "Attendance service is temporarily unreachable."
    });
  }
}
