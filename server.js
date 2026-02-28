const express = require("express");
const path = require("path");
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;
const OWNER_PASSWORD = process.env.PAWMISH_PASSWORD || "pawmish2026";

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- Helpers ---

function bookingToApi(row) {
  return {
    id: row.id,
    date: row.date,
    time: row.time,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email || "",
    dogName: row.dog_name,
    notes: row.notes || "",
    status: row.status,
    created: row.created_at,
  };
}

// --- Auth middleware ---

async function requireOwner(req, res, next) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ error: "Not authenticated" });

  const { data } = await supabase
    .from("sessions")
    .select("token")
    .eq("token", token)
    .single();

  if (!data) return res.status(401).json({ error: "Invalid session" });
  next();
}

// --- Auth routes ---

app.post("/api/login", async (req, res) => {
  const { password } = req.body;
  if (password !== OWNER_PASSWORD) {
    return res.status(401).json({ error: "Wrong password" });
  }
  const token = crypto.randomBytes(32).toString("hex");
  await supabase.from("sessions").insert({ token });
  res.json({ token });
});

app.post("/api/logout", requireOwner, async (req, res) => {
  const token = req.headers.authorization.replace("Bearer ", "");
  await supabase.from("sessions").delete().eq("token", token);
  res.json({ ok: true });
});

// --- Availability routes ---

app.get("/api/availability", async (req, res) => {
  const { data } = await supabase.from("availability").select("*");

  const availability = {};
  for (const row of data || []) {
    if (!availability[row.day_of_week]) {
      availability[row.day_of_week] = [];
    }
    availability[row.day_of_week].push(row.time_slot);
  }

  // Sort time slots within each day
  for (const day of Object.keys(availability)) {
    availability[day].sort();
  }

  res.json(availability);
});

app.post("/api/availability", requireOwner, async (req, res) => {
  // req.body is { "monday": ["09:00", "09:30"], ... }
  // Replace all rows: delete everything, then insert new rows
  await supabase.from("availability").delete().neq("id", 0);

  const rows = [];
  for (const [day, slots] of Object.entries(req.body)) {
    for (const slot of slots) {
      rows.push({ day_of_week: day, time_slot: slot });
    }
  }

  if (rows.length > 0) {
    await supabase.from("availability").insert(rows);
  }

  res.json({ ok: true });
});

// --- Booking routes ---

app.get("/api/slots", async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ error: "date required" });

  const dayOfWeek = new Date(date + "T12:00:00").getDay();
  const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const dayName = dayNames[dayOfWeek];

  // Get available time slots for this day of week
  const { data: availRows } = await supabase
    .from("availability")
    .select("time_slot")
    .eq("day_of_week", dayName);

  const daySlots = (availRows || []).map((r) => r.time_slot).sort();

  // Get booked (non-rejected) slots for this date
  const { data: bookedRows } = await supabase
    .from("bookings")
    .select("time")
    .eq("date", date)
    .neq("status", "rejected");

  const bookedSlots = (bookedRows || []).map((r) => r.time);

  const slots = daySlots.map((slot) => ({
    time: slot,
    available: !bookedSlots.includes(slot),
  }));

  res.json(slots);
});

app.post("/api/bookings", async (req, res) => {
  const { date, time, customerName, customerPhone, customerEmail, dogName, notes } = req.body;
  if (!date || !time || !customerName || !customerPhone || !dogName) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  // Check for existing booking on this slot
  const { data: existing } = await supabase
    .from("bookings")
    .select("id")
    .eq("date", date)
    .eq("time", time)
    .neq("status", "rejected")
    .limit(1);

  if (existing && existing.length > 0) {
    return res.status(409).json({ error: "Slot already taken" });
  }

  const id = crypto.randomBytes(8).toString("hex");

  const { data: inserted, error } = await supabase
    .from("bookings")
    .insert({
      id,
      date,
      time,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: customerEmail || "",
      dog_name: dogName,
      notes: notes || "",
      status: "pending",
    })
    .select()
    .single();

  if (error) return res.status(500).json({ error: error.message });
  res.json(bookingToApi(inserted));
});

app.get("/api/bookings", requireOwner, async (req, res) => {
  const { data } = await supabase
    .from("bookings")
    .select("*")
    .order("date", { ascending: true })
    .order("time", { ascending: true });

  res.json((data || []).map(bookingToApi));
});

app.put("/api/bookings/:id/accept", requireOwner, async (req, res) => {
  const { data: booking, error } = await supabase
    .from("bookings")
    .update({ status: "accepted" })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error || !booking) return res.status(404).json({ error: "Not found" });
  res.json(bookingToApi(booking));
});

app.put("/api/bookings/:id/reject", requireOwner, async (req, res) => {
  const { data: booking, error } = await supabase
    .from("bookings")
    .update({ status: "rejected" })
    .eq("id", req.params.id)
    .select()
    .single();

  if (error || !booking) return res.status(404).json({ error: "Not found" });
  res.json(bookingToApi(booking));
});

app.listen(PORT, () => {
  console.log(`PawMish running at http://localhost:${PORT}`);
});
