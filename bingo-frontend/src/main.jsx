import { render } from "preact";
import { inject } from "@vercel/analytics";
import { App } from "./app";
import ServerWakeGate from "./components/ServerWakeGate";
import { installHttpAuth } from "./utils/http";
import "./index.css";

installHttpAuth();

// Cookieless page-view analytics, only on the deployed build. Query strings are dropped
// so search terms never leave the browser.
if (import.meta.env.PROD) {
  inject({
    beforeSend: (event) => ({ ...event, url: event.url.split("?")[0] }),
  });
}

render(
  <ServerWakeGate>
    <App />
  </ServerWakeGate>,
  document.getElementById("app")
);
