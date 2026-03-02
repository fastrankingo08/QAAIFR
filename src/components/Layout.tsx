import { useState } from "react";
import Header from "../components/Header";
import Sidenav from "../components/Sidenav";

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const toggleSidebar = () => setIsCollapsed((prev) => !prev);

  return (
    <div className="flex min-h-screen bg-gray-50">

      <Sidenav isCollapsed={isCollapsed} toggleSidebar={toggleSidebar} />

   
      <div
        className={`flex flex-col transition-all duration-300 w-full ${
          isCollapsed ? "pl-[70px]" : "pl-[240px]"
        }`}
      >
        <Header toggleSidebar={toggleSidebar} />

      
        <div className="p-6 lg:px-20">
          {children}
        </div>
      </div>
    </div>
  );
};

export default Layout;

