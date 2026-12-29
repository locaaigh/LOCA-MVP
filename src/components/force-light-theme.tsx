"use client";

import { useEffect } from "react";

/**
 * Mientras está montado, quita `.dark` de <html> y evita que el
 * ThemeProvider lo vuelva a poner; al desmontar restaura lo que había.
 * Complementa a la clase CSS `force-light` (que ya fija los tokens claros
 * antes de hidratar): esto cubre lo que cuelga del html, como el fondo del
 * body, el scrollbar y las utilidades `dark:`.
 */
export function ForceLightTheme() {
  useEffect(() => {
    const html = document.documentElement;
    const hadDark = html.classList.contains("dark");
    html.classList.remove("dark");

    const observer = new MutationObserver(() => {
      if (html.classList.contains("dark")) html.classList.remove("dark");
    });
    observer.observe(html, { attributes: true, attributeFilter: ["class"] });

    return () => {
      observer.disconnect();
      if (hadDark) html.classList.add("dark");
    };
  }, []);

  return null;
}
