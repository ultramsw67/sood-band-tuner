import { createRoot } from "react-dom/client"
import { registerSW } from "virtual:pwa-register"
import { App } from "./App"
import "./styles.css"

registerSW({ immediate: true })

const root = document.getElementById("root")
if (!root) throw new Error("root가 없어요")
createRoot(root).render(<App />)
