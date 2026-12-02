
import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../components/Navbar";

function MainLayout() {
  const [dark, setDark] = useState(
    () => localStorage.getItem("j-crescent-theme") === "dark"
  );

  useEffect(() => {
    localStorage.setItem("j-crescent-theme", dark ? "dark" : "light");
  }, [dark]);

  return (
    <div
      className={`min-h-screen transition-colors duration-300 ${
        dark
          ? "dark bg-espresso text-cream"
          : "bg-ivory text-espresso"
      }`}
    >
      <Navbar dark={dark} setDark={setDark} />

      <main className="mx-auto min-h-[calc(100vh-80px)] max-w-[1600px] px-5 py-8 lg:px-10">
        <Outlet />
      </main>
    </div>
  );
}

export default MainLayout;
