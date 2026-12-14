import { render } from "preact";
import { App } from "./app";
import ServerWakeGate from "./components/ServerWakeGate";
import { installHttpAuth } from "./utils/http";
import "./index.css";

installHttpAuth();

render(
  <ServerWakeGate>
    <App />
  </ServerWakeGate>,
  document.getElementById("app")
);
