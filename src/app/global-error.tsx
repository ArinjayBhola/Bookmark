"use client";
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en" style={{ colorScheme: "light" }}>
      <body
        style={{
          margin: 0,
          background: "#f7f8f6",
          color: "#202622",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <main style={{ maxWidth: 600, margin: "10vh auto", padding: 24 }}>
          <p>Terrain Vault</p>
          <h1>We couldn’t open the atlas.</h1>
          <p>Reload the application to try again.</p>
          <button
            onClick={reset}
            style={{
              background: "#2f5d46",
              color: "#fff",
              border: 0,
              borderRadius: 6,
              padding: "12px 20px",
              fontSize: 16,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
