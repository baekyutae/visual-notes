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
  // 넓은 화면에서 목차를 접어 둔 상태(브라우저에 저장). 좁은 화면에서는 목차가 서랍이라 navOpen을 쓴다.
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      return localStorage.getItem("vn-nav") === "collapsed";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("vn-nav", navCollapsed ? "collapsed" : "open");
    } catch {
      /* 무시 */
    }
  }, [navCollapsed]);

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

  // 메뉴 버튼: 목차가 서랍인 폭(레슨 1500px, 처음 화면 1240px 이하)에서는 서랍을 열고, 넓은 화면에서는 목차 열을 접었다 편다.
  const drawerQuery = route.name === "lesson" ? "(max-width: 1500px)" : "(max-width: 1240px)";
  const toggleNav = () => {
    if (window.matchMedia(drawerQuery).matches) setNavOpen((v) => !v);
    else setNavCollapsed((v) => !v);
  };

  const found = route.name === "lesson" ? findLesson(route.track, route.slug) : undefined;
  useEffect(() => {
    document.title = found ? `${found.lesson.title} · Visual Notes` : "Visual Notes";
  }, [found]);

  return (
    <div className={`vn-app route-${route.name}`}>
      <TopBar onSearch={() => setSearchOpen(true)} onMenu={toggleNav} navCollapsed={navCollapsed} found={found} />
      <div className={`vn-body ${route.name === "lesson" ? "is-lesson" : "is-home"} ${navCollapsed ? "nav-collapsed" : ""}`}>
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
