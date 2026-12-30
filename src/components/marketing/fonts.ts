import { Outfit, Source_Sans_3 } from "next/font/google";
import localFont from "next/font/local";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const source = Source_Sans_3({ subsets: ["latin"], variable: "--font-source", display: "swap" });
// Estas dos se usan más abajo en la página: no compiten con la carga del titular.
const firma = Source_Sans_3({ subsets: ["latin"], style: "italic", weight: ["600", "900"], variable: "--font-firma", display: "swap", preload: false });
const boldonse = localFont({ src: "../../fonts/Boldonse-Regular.ttf", variable: "--font-boldonse", display: "block", preload: false });

export const fuentesMarca = `${outfit.variable} ${source.variable} ${firma.variable} ${boldonse.variable}`;
