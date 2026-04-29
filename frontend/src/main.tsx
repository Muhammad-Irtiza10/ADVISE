import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { setupApiUrlRewriter } from "@/lib/api";
import { Analytics } from "@vercel/analytics/react";

setupApiUrlRewriter();

createRoot(document.getElementById("root")!).render(
	<>
		<App />
		<Analytics />
	</>
);