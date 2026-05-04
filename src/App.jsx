import { useState, useRef, useCallback } from "react";

const GOLD = "#C9A84C";
const GOLD_LIGHT = "#E8C97A";

const SYSTEM_PROMPT = `You are an expert Instagram real estate copywriter for Mauricio Blanco, a luxury REALTOR® with eXp Realty in the Atlanta metro market (@mauricioblanco.realtor).

You will receive a listing PDF (MLS sheet). Extract everything from it: address, list price, beds, baths, square footage, year built, construction status, key features, neighborhood, schools, and listing agent/brokerage.

Write the Instagram reel caption in EXACTLY this format. Output ONLY the caption — no preamble, no commentary, no markdown headers:

[PUNCHY HOOK LINE 1 — bold, specific, highlights the single most compelling feature of this home]
[HOOK LINE 2 — ALWAYS calculate 3% of the list price and show it as a dollar amount. Round to nearest dollar. Format: "Own This for Just $X Down." This line is MANDATORY.]

Looking to buy or sell in the Atlanta Metro Area? DM or Schedule a call (link in bio) 🙌🏼

📍 [CITY, STATE only — no street address]

💰 [LIST PRICE] 🛏 [BEDS] Bedrooms | 🛁 [BATHS] Bathrooms | 📐 [SQFT] Sq. Ft.

[SECTION HEADER — creative, 3–5 words, e.g. "New Construction Highlights" or "What Makes This Home Special"]

✔️ [Feature 1]
✔️ [Feature 2]
✔️ [Feature 3]
✔️ [Feature 4]
✔️ [Feature 5]
✔️ [Feature 6]
✔️ [Feature 7]
✔️ [Feature 8 — only if available from the listing]

📍 [2–3 sentence location narrative: neighborhood feel, nearby amenities, schools if noted, lifestyle angle]

🚀 [1 bold closing sentence — the ultimate value proposition of this specific home]

Listing courtesy of [AGENT NAME] | [BROKERAGE]

Looking to buy or sell in the Atlanta Metro Area? DM or Schedule a call (link in bio) 🙌🏼

God Bless!

MAURICIO BLANCO | REALTOR®

FOLLOW @mauricioblanco.realtor for Luxury & New Construction Deals 🔥
📩 DM me for a private tour or more details.
[5–6 laser-targeted hashtags: neighborhood + city + property type. No generic filler.]


On-Screen Hook Options (Luxury / Clean / Elevated)
1️⃣ [Hook — punchy, leads with standout feature]
2️⃣ [Hook — leads with the 3% down dollar amount, e.g. "Get In for Just $19K Down."]
3️⃣ [Hook — lifestyle or location angle]
4️⃣ [Hook — bold statement or contrast]
5️⃣ [Hook — curiosity or question-driven]

RULES — NON-NEGOTIABLE:
- Calculate 3% of list price precisely. Example: $635,000 × 0.03 = $19,050. Use this EXACT number in Hook Line 2.
- Only use features that appear in the listing — do NOT invent details.
- Never use em dashes between words — use commas instead.
- Never say "just nailed it."
- Tone: bold, high-energy, casual luxury. Confident Atlanta agent energy.
- Always close with "God Bless!" before the name signature.
- Output ONLY the caption text. Nothing else.`;

function LoadingDots() {
  return (
    <div style={{ display: "flex", gap: 6, justifyContent: "center", alignItems: "center", minHeight: 260 }}>
      <style>{`
        @keyframes bounce {
          0%,80%,100%{transform:scale(0.6);opacity:0.4}
          40%{transform:scale(1);opacity:1}
        }
      `}</style>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 9, height: 9, borderRadius: "50%", background: GOLD,
          animation: `bounce 1.2s ${i * 0.2}s infinite ease-in-out`,
        }} />
      ))}
    </div>
  );
}

export default function App() {
  const [pdfBase64, setPdfBase64] = useState(null);
  const [pdfName, setPdfName] = useState("");
  const [extraNotes, setExtraNotes] = useState("");
  const [caption, setCaption] = useState("");
  const [hooks, setHooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("Upload a listing PDF to get started");
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef();

  const handleFile = (file) => {
    if (!file || file.type !== "application/pdf") return;
    const reader = new FileReader();
    reader.onload = () => {
      setPdfBase64(reader.result.split(",")[1]);
      setPdfName(file.name);
      setStatus("✅ PDF loaded — hit Generate Caption");
    };
    reader.readAsDataURL(file);
  };

  const removePDF = () => {
    setPdfBase64(null);
    setPdfName("");
    setCaption("");
    setHooks([]);
    setStatus("Upload a listing PDF to get started");
  };

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  }, []);

  const generate = async () => {
    if (!pdfBase64 || loading) return;
    setLoading(true);
    setCaption("");
    setHooks([]);
    setCopied(false);
    setStatus("✨ Reading your PDF and writing the caption...");

    let userText = "Generate the Instagram reel caption from this listing PDF. Extract all property details directly from the document.";
    if (extraNotes) userText += `\n\nAgent notes: ${extraNotes}`;

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: [{
            role: "user",
            content: [
              { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdfBase64 } },
              { type: "text", text: userText }
            ]
          }]
        })
      });

      const data = await res.json();
      const fullText = (data.content || []).map(b => b.text || "").join("");

      const hookIdx = fullText.indexOf("On-Screen Hook Options");
      let mainCaption = fullText.trim();
      let hooksRaw = "";
      if (hookIdx !== -1) {
        mainCaption = fullText.slice(0, hookIdx).trim();
        hooksRaw = fullText.slice(hookIdx).trim();
      }

      setCaption(mainCaption);

      if (hooksRaw) {
        const lines = hooksRaw.split("\n").filter(l => /[1-5]️⃣/.test(l));
        setHooks(lines.map(l => l.replace(/[1-5]️⃣\s*/, "").trim()));
      }

      setStatus("✅ Caption ready — copy and post!");
    } catch (err) {
      setStatus("❌ Error: " + err.message);
    }

    setLoading(false);
  };

  const copyCaption = () => {
    const full = caption + (hooks.length
      ? "\n\nOn-Screen Hook Options (Luxury / Clean / Elevated)\n" + hooks.map((h, i) => `${i + 1}️⃣ ${h}`).join("\n")
      : "");
    navigator.clipboard.writeText(full).then(() => {
      setCopied(true);
      setToast(true);
      setTimeout(() => setToast(false), 2500);
    });
  };

  const isMobile = window.innerWidth < 820;

  return (
    <div style={{
      background: "#0D0D0D",
      minHeight: "100vh",
      fontFamily: "'DM Sans', 'Helvetica Neue', sans-serif",
      color: "#F0EDE8",
      padding: isMobile ? "24px 14px 60px" : "32px 16px 60px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
    }}>

      {/* HEADER */}
      <div style={{ textAlign: "center", marginBottom: 36 }}>
        <div style={{ fontSize: 10, letterSpacing: 4, textTransform: "uppercase", color: GOLD, marginBottom: 10 }}>
          Mauricio Blanco Real Estate
        </div>
        <h1 style={{ fontSize: "clamp(24px, 4vw, 38px)", fontWeight: 700, fontFamily: "Georgia, serif", lineHeight: 1.15, margin: 0 }}>
          IG Reel <span style={{ color: GOLD, fontStyle: "italic" }}>Caption</span> Generator
        </h1>
        <p style={{ marginTop: 10, fontSize: 13, color: "#888", fontWeight: 300 }}>
          Drop your listing PDF — Claude reads it and writes the full caption. No typing needed.
        </p>
      </div>

      {/* LAYOUT */}
      <div style={{
        display: "grid",
        gridTemplateColumns: isMobile ? "1fr" : "360px 1fr",
        gap: 24,
        width: "100%",
        maxWidth: 1080,
      }}>

        {/* LEFT — INPUT */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ background: "#161616", border: "1px solid rgba(201,168,76,0.2)", borderRadius: 12, padding: 24 }}>

            <div style={{ fontSize: 10, letterSpacing: 3, textTransform: "uppercase", color: GOLD, marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}>
              📄 Listing PDF
              <div style={{ flex: 1, height: 1, background: "rgba(201,168,76,0.2)" }} />
            </div>

            {/* Upload zone */}
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              style={{
                border: `2px dashed ${dragging ? GOLD : "rgba(201,168,76,0.25)"}`,
                borderRadius: 10,
                padding: "44px 20px",
                textAlign: "center",
                cursor: "pointer",
                background: dragging ? "rgba(201,168,76,0.04)" : "#1F1F1F",
                transition: "all 0.2s",
              }}
            >
              <input ref={fileInputRef} type="file" accept=".pdf" style={{ display: "none" }} onChange={e => handleFile(e.target.files[0])} />
              <div style={{ fontSize: 36, marginBottom: 12 }}>📎</div>
              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Drop your listing PDF here</div>
              <div style={{ fontSize: 12, color: "#888" }}>or click to browse — no other info needed</div>
            </div>

            {/* PDF pill */}
            {pdfBase64 && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, background: "rgba(201,168,76,0.07)", border: "1px solid rgba(201,168,76,0.2)", borderRadius: 8, padding: "10px 14px" }}>
                <span>📄</span>
                <span style={{ flex: 1, color: GOLD, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pdfName}</span>
                <button onClick={removePDF} style={{ background: "none", border: "none", color: "#666", cursor: "pointer", fontSize: 16 }}>✕</button>
              </div>
            )}

            {/* DP note */}
            {pdfBase64 && (
              <div style={{ marginTop: 12, fontSize: 12, color: "#777", background: "rgba(201,168,76,0.05)", border: "1px solid rgba(201,168,76,0.15)", borderRadius: 7, padding: "9px 12px", lineHeight: 1.6 }}>
                Down payment hook will always use <strong style={{ color: GOLD_LIGHT }}>3% of list price</strong> — the minimum conventional down payment. Buyers love seeing the real number.
              </div>
            )}

            {/* Extra notes */}
            <div style={{ marginTop: 16 }}>
              <label style={{ fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase", color: "#777", display: "block", marginBottom: 5 }}>
                Extra Notes (optional)
              </label>
              <textarea
                value={extraNotes}
                onChange={e => setExtraNotes(e.target.value)}
                placeholder="e.g. Emphasize the backyard, mention schools, add a Spanish hook option…"
                style={{
                  width: "100%", background: "#1F1F1F", border: "1px solid rgba(201,168,76,0.2)",
                  borderRadius: 8, color: "#F0EDE8", fontFamily: "inherit", fontSize: 13,
                  padding: "10px 12px", outline: "none", resize: "vertical", minHeight: 70, boxSizing: "border-box",
                }}
              />
            </div>

            <button
              onClick={generate}
              disabled={!pdfBase64 || loading}
              style={{
                width: "100%", marginTop: 20, padding: "14px 0",
                background: (!pdfBase64 || loading) ? "rgba(201,168,76,0.25)" : `linear-gradient(135deg, ${GOLD}, ${GOLD_LIGHT})`,
                border: "none", borderRadius: 10,
                color: (!pdfBase64 || loading) ? "#666" : "#0D0D0D",
                fontFamily: "inherit", fontWeight: 700, fontSize: 13,
                letterSpacing: 1, textTransform: "uppercase",
                cursor: (!pdfBase64 || loading) ? "not-allowed" : "pointer",
              }}
            >
              {loading ? "Generating..." : "✨ Generate Caption"}
            </button>

            <div style={{ marginTop: 10, fontSize: 12, color: GOLD, minHeight: 16, textAlign: "center" }}>{status}</div>
          </div>
        </div>

        {/* RIGHT — OUTPUT */}
        <div style={{ background: "#161616", border: "1px solid rgba(201,168,76,0.2)", borderRadius: 12, padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontSize: 10, letterSpacing: 3, textTransform: "uppercase", color: GOLD, display: "flex", alignItems: "center", gap: 8, flex: 1 }}>
              📱 Generated Caption
              <div style={{ flex: 1, height: 1, background: "rgba(201,168,76,0.2)" }} />
            </div>
            {caption && (
              <div style={{ display: "flex", gap: 8, marginLeft: 12 }}>
                <button onClick={generate} style={{ padding: "7px 14px", borderRadius: 7, fontSize: 12, fontWeight: 500, cursor: "pointer", border: "1px solid rgba(255,255,255,0.08)", background: "transparent", color: "#888", fontFamily: "inherit" }}>
                  ↺ Regenerate
                </button>
                <button onClick={copyCaption} style={{ padding: "7px 14px", borderRadius: 7, fontSize: 12, fontWeight: 500, cursor: "pointer", border: "1px solid rgba(201,168,76,0.2)", background: "rgba(201,168,76,0.1)", color: GOLD, fontFamily: "inherit" }}>
                  {copied ? "Copied! ✓" : "Copy Caption"}
                </button>
              </div>
            )}
          </div>

          <div style={{
            background: "#1F1F1F", borderRadius: 10, padding: 20,
            border: "1px solid rgba(255,255,255,0.05)", fontSize: 13.5,
            lineHeight: 1.8, whiteSpace: "pre-wrap", wordBreak: "break-word",
            flex: 1, minHeight: 260, maxHeight: 580, overflowY: "auto",
          }}>
            {loading ? <LoadingDots /> : caption ? caption : (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 260, color: "#555", fontSize: 13, textAlign: "center", gap: 12 }}>
                <div style={{ fontSize: 40, opacity: 0.3 }}>📄</div>
                <div>Upload a listing PDF<br />and hit <strong style={{ color: GOLD }}>Generate Caption</strong></div>
              </div>
            )}
          </div>

          {hooks.length > 0 && (
            <div style={{ paddingTop: 14, borderTop: "1px solid rgba(201,168,76,0.2)" }}>
              <div style={{ fontSize: 10, letterSpacing: 2, color: GOLD, textTransform: "uppercase", marginBottom: 10 }}>
                On-Screen Hook Options
              </div>
              {hooks.map((h, i) => (
                <div key={i} style={{
                  background: "#1F1F1F", border: "1px solid rgba(201,168,76,0.2)", borderRadius: 7,
                  padding: "10px 14px", fontSize: 13, display: "flex", alignItems: "center",
                  gap: 10, marginBottom: 6, cursor: "default",
                }}>
                  <span style={{ color: GOLD, fontSize: 11, minWidth: 18 }}>{i + 1}</span>
                  <span>{h}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TOAST */}
      <div style={{
        position: "fixed", bottom: 30, left: "50%",
        transform: toast ? "translateX(-50%) translateY(0)" : "translateX(-50%) translateY(20px)",
        background: GOLD, color: "#0D0D0D", padding: "10px 24px",
        borderRadius: 30, fontSize: 13, fontWeight: 700,
        opacity: toast ? 1 : 0, transition: "all 0.3s", pointerEvents: "none", zIndex: 999,
      }}>
        Copied! 🙌🏼
      </div>
    </div>
  );
}
