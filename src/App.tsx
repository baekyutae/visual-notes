import { useEffect, useState } from "react";
import { useRoute } from "./router";
import { Home } from "./components/Home";
import { LessonPage } from "./components/LessonPage";
import { Sidebar } from "./components/Sidebar";
import { TopBar } from "./components/TopBar";
import { Search } from "./components/Search";
import { findLesson } from "./content";

export function App() {
  const route = useRoute();
  const [searchOpen, setSearchOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => setNavOpen(false), [route]);

  const found = route.name === "lesson" ? findLesson(route.track, route.slug) : undefined;
  useEffect(() => {
    document.title = found ? `${found.lesson.title} · Visual Notes` : "Visual Notes";
  }, [found]);

  return (
    <div className={`vn-app route-${route.name}`}>
      <TopBar onSearch={() => setSearchOpen(true)} onMenu={() => setNavOpen((v) => !v)} found={found} />
      <div className={`vn-body ${route.name === "lesson" ? "is-lesson" : "is-home"}`}>
        <Sidebar route={route} open={navOpen} onClose={() => setNavOpen(false)} />
        <main className="vn-main" id="main">
          {route.name === "lesson" && found ? (
            <LessonPage key={`${route.track}/${route.slug}`} route={route} found={found} />
          ) : route.name === "lesson" ? (
            <NotFound />
          ) : (
            <Home />
          )}
        </main>
      </div>
      {searchOpen && <Search onClose={() => setSearchOpen(false)} />}
    </div>
  );
}

function NotFound() {
  return (
    <div className="vn-empty">
      <h1>레슨을 찾지 못했습니다</h1>
      <p>
        주소를 확인하거나 <a href="#/">처음 화면</a>으로 돌아가세요.
      </p>
    </div>
  );
}
