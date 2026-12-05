"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ru">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "#f3f6fa",
          color: "#172b45",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <main
          style={{
            maxWidth: 520,
            width: "100%",
            background: "#ffffff",
            border: "1px solid #dce3ec",
            borderRadius: 14,
            padding: 28,
          }}
        >
          <p
            style={{
              margin: "0 0 8px",
              fontSize: 12,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#53657c",
            }}
          >
            Stroysnab.tj
          </p>
          <h1 style={{ margin: "0 0 12px", fontSize: 28, lineHeight: 1.2 }}>
            Временная ошибка сервиса
          </h1>
          <p style={{ margin: "0 0 22px", fontSize: 15, lineHeight: 1.6, color: "#53657c" }}>
            Не удалось отобразить страницу. Повторите попытку или перейдите на главную.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                minHeight: 44,
                padding: "0 20px",
                borderRadius: 8,
                border: 0,
                background: "#074089",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              Попробовать снова
            </button>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              style={{
                minHeight: 44,
                padding: "0 20px",
                borderRadius: 8,
                border: "1px solid #dce3ec",
                background: "#ffffff",
                color: "#074089",
                fontWeight: 600,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              На главную
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
