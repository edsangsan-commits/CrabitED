// clemo-api.js
// Firebase 프론트엔드에서 직접 호출할 수 없으므로
// 이 파일을 Railway 같은 서버에 올리거나,
// 아니면 Firebase Functions로 쓸 수도 있어요.
//
// ✅ 사용법: fetch("https://your-server.com/clemo?cno=dqasa7nr")

const express = require("express");
const app = express();

// 5분 캐시 (Puppeteer 없이 빠르게 동작)
let cache = {};

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*"); // CORS 허용
  next();
});

app.get("/clemo", async (req, res) => {
  const cno = req.query.cno;
  if (!cno) return res.status(400).json({ error: "cno 파라미터가 필요해요" });

  const now = Date.now();

  // 캐시 유효하면 즉시 반환 (5분)
  if (cache[cno] && now - cache[cno].time < 5 * 60 * 1000) {
    return res.json({ ...cache[cno].data, cached: true });
  }

  try {
    const response = await fetch(`https://www.clemo.co.kr/card?cno=${cno}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
        "Accept-Language": "ko-KR,ko;q=0.9",
      },
    });

    const html = await response.text();

    // HTML에서 result 변수 추출
    const match = html.match(/const result = ({.*?});/s);
    if (!match) {
      return res.status(500).json({ error: "카드 데이터를 찾을 수 없어요" });
    }

    const result = JSON.parse(match[1]);

    // 필요한 3가지 데이터만 추출
    const expireDt = result.cardExpireDt || "";
    const formatted = {
      clemoNo: result.maskingClemoNo || result.clemoNo || "-",
      date: expireDt
        ? `${expireDt.substring(4, 6)}/${expireDt.substring(6, 8)}`
        : "-",
      balance: result.balAmt ?? 0,
    };

    // 캐시 저장
    cache[cno] = { data: formatted, time: now };

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "서버 오류: " + err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Clemo API 서버 실행 중: http://localhost:${PORT}`));
