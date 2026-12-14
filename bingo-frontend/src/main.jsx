import { render } from "preact";
import { App } from "./app";
import ServerWakeGate from "./components/ServerWakeGate";
import "./index.css";

render(
  <ServerWakeGate>
    <App />
  </ServerWakeGate>,
  document.getElementById("app")
);
