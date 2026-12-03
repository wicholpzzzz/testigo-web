export const metadata = {
  title: "TESTIGO",
  description: "Lo que pasa en el mundo, al momento.",
  icons: { icon: "/icono-192.png", apple: "/apple-touch-icon.png" },
  // en iPhone, "Agregar a inicio" la abre a pantalla completa con el nombre TESTIGO
  appleWebApp: { capable: true, title: "TESTIGO", statusBarStyle: "black-translucent" },
};

export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0e0e10" };

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;600;800&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
