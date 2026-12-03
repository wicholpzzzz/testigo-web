// Para que el acceso directo en la pantalla de inicio se vea y abra como una app
export default function manifest() {
  return {
    name: "TESTIGO",
    short_name: "TESTIGO",
    description: "Lo que pasa en el mundo, al momento.",
    start_url: "/",
    display: "standalone",
    background_color: "#0e0e10",
    theme_color: "#0e0e10",
    icons: [
      { src: "/icono-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icono-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
