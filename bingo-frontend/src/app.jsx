import { Router, route } from "preact-router";
import { useEffect, useState } from "preact/hooks";
import useAuthStore from "../store/authStore";
import Register from "./routes/regiter/register";
import Home from "./routes/home";
import Game from "./routes/game/game";
import { ProtectedRoute } from "../utils/ProtectedRoute";
import GameID from "./routes/game/ID/gameID";
import Playing from "./routes/playing/playing";
import Games from "./routes/games/games";
import Terms from "./pages/Terms";
import Privacy from "./pages/Privacy";
import NotFound from "./routes/NotFound";
import AmbientMusic from "./components/AmbientMusic";

const initialPath = typeof window !== "undefined" ? window.location.pathname : "/";

export function App() {
  const { login, isAuthenticated } = useAuthStore();
  const [currentPath, setCurrentPath] = useState(initialPath);
  const [showNavBar, setShowNavBar] = useState(
    () => !(initialPath.startsWith("/playing/") || /^\/game\/[^/]+$/.test(initialPath))
  );

  useEffect(() => {
    isAuthenticated();
  }, []);

  const handleLogin = (token) => {
    login(token);
    route("/games");
  };

  const handleRouteChange = (e) => {
    const path = (e.url || "").split("?")[0];
    setCurrentPath(path);
    const isImmersive = path.startsWith("/playing/") || /^\/game\/[^/]+$/.test(path);
    setShowNavBar(!isImmersive);
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--bingo-felt-deep)]">
      <AmbientMusic path={currentPath} />
      <main
        className={`min-h-0 flex-1 overflow-x-hidden ${showNavBar ? "overflow-y-auto" : "overflow-hidden"}`}
      >
        <Router onChange={handleRouteChange}>
          <Home path="/" />
          <Register path="/login" onLogin={handleLogin} />
          <Terms path="/terms" />
          <Privacy path="/privacy" />
          <ProtectedRoute Component={Game} path="/games" />
          <ProtectedRoute Component={Games} path="/game" />
          <ProtectedRoute Component={GameID} path="/game/:id" />
          <ProtectedRoute Component={Playing} path="/playing/:id" />
          <NotFound default />
        </Router>
      </main>
    </div>
  );
}
