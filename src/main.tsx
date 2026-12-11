import { createRoot } from "react-dom/client"
import { startUpdates } from "./update"
import { App } from "./App"
import "./styles.css"

startUpdates()

const root = document.getElementById("root")
if (!root) throw new Error("root가 없어요")
createRoot(root).render(<App />)
