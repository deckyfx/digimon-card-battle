import { createRoot } from "react-dom/client";

import App from "@react-app/App";
import "@public/global.css";

const root = createRoot(document.getElementById("root")!);
root.render(<App />);
