import { PublicFooter, PublicNav } from "@/components/PublicChrome";
import { getDict } from "@/lib/i18n";

export const metadata = { title: "API" };

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://your-site.vercel.app";

export default async function ApiDocs() {
  const { t, lang } = await getDict();
  const vi = lang === "vi";
  const curl = `curl -X POST ${site}/api/v1/predict \\
  -H "Authorization: Bearer tks_your_key" \\
  -H "Content-Type: application/json" \\
  -d '{"texts": ["Giao nhanh, hàng đẹp", "Hàng lỗi, không ai trả lời"]}'`;
  const resp = `{
  "model": "phobert-imb-v1",
  "results": [
    { "text": "Giao nhanh, hàng đẹp", "label": "pos", "confidence": 0.993,
      "probabilities": { "neg": 0.002, "neu": 0.005, "pos": 0.993 }, "low_confidence": false },
    { "text": "Hàng lỗi, không ai trả lời", "label": "neg", "confidence": 0.951,
      "probabilities": { "neg": 0.951, "neu": 0.041, "pos": 0.008 }, "low_confidence": false }
  ]
}`;
  const errors: [string, string, string][] = [
    ["400", "bad_input", vi ? "Thiếu texts, hoặc hơn 100 mục" : "texts missing, or more than 100 items"],
    ["401", "invalid_key", vi ? "Khóa sai hoặc đã thu hồi" : "Key is wrong or revoked"],
    ["429", "quota_exceeded", vi ? "Hết hạn mức ngày (reset 0h UTC)" : "Daily quota used up (resets at 00:00 UTC)"],
    ["502", "model_unavailable", vi ? "Máy chủ mô hình đang khởi động, thử lại sau 1 phút" : "Model server waking up, retry in a minute"],
    ["503", "service_cap", vi ? "Toàn dịch vụ đã đạt giới hạn miễn phí hôm nay" : "The whole service hit today's free limit"],
  ];
  return (
    <>
      <PublicNav t={t} />
      <main className="mx-auto max-w-[760px] px-5 pt-14">
        <p className="eyebrow">API v1</p>
        <h1 className="font-editorial mt-3 text-[2.4rem] leading-tight text-[#24231e]">POST /api/v1/predict</h1>
        <p className="quote-rule mt-5 leading-relaxed text-ink-soft">
          {vi ? "Gửi tối đa 100 đánh giá mỗi lần gọi. Mỗi đánh giá tính vào hạn mức ngày của tài khoản sở hữu khóa. Tạo khóa ở mục Khóa API sau khi đăng nhập." : "Send up to 100 reviews per call. Each review counts toward the daily quota of the account that owns the key. Create a key under API keys after signing in."}
        </p>
        <h2 className="font-editorial mt-10 text-[1.4rem]">{vi ? "Yêu cầu" : "Request"}</h2>
        <pre className="inset mt-3 overflow-x-auto p-4 font-mono text-[0.8rem] leading-relaxed">{curl}</pre>
        <h2 className="font-editorial mt-10 text-[1.4rem]">{vi ? "Phản hồi" : "Response"}</h2>
        <pre className="inset mt-3 overflow-x-auto p-4 font-mono text-[0.8rem] leading-relaxed">{resp}</pre>
        <p className="mt-3 text-[0.88rem] text-muted">{vi ? "low_confidence là true khi xác suất cao nhất dưới 0,60." : "low_confidence is true when the top probability is under 0.60."}</p>
        <h2 className="font-editorial mt-10 text-[1.4rem]">{vi ? "Lỗi" : "Errors"}</h2>
        <div className="card mt-3 overflow-x-auto">
          <table className="table">
            <thead><tr><th>HTTP</th><th>code</th><th>{vi ? "Ý nghĩa" : "Meaning"}</th></tr></thead>
            <tbody>{errors.map(([s, c, m]) => <tr key={c}><td className="tabular">{s}</td><td className="font-mono text-[0.8rem]">{c}</td><td>{m}</td></tr>)}</tbody>
          </table>
        </div>
      </main>
      <PublicFooter t={t} />
    </>
  );
}
