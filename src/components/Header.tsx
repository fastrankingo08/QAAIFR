// src/components/Header.tsx
import React, { useState, useEffect } from "react";
import CollapseIcon from "../../src/icons/CollapseIcon";
import { avatar } from "../assets/assets";

interface HeaderProps {
  toggleSidebar: () => void;
}

const Header = ({ toggleSidebar }: HeaderProps) => {
  const [displayName, setDisplayName] = useState("Guest (loading...)");

  useEffect(() => {
    // Read from localStorage when component mounts
    const savedEmail = localStorage.getItem("user_email");
    
    console.log("Header mounted → reading user_email from localStorage:", savedEmail);

    if (savedEmail) {
      // Extract username part and capitalize
      const namePart = savedEmail.split("@")[0];
      const niceName = namePart.charAt(0).toUpperCase() + namePart.slice(1);
      setDisplayName(niceName);
      console.log("Header set displayName to:", niceName);
    } else {
      console.log("Header: No user_email found in localStorage");
    }
  }, []); // Runs once when Header mounts

  const userRole = "General Manager"; // can make dynamic later

  return (
    <header
      className="
        flex items-center justify-between 
        bg-white text-black 
        h-auto sm:h-[70px] 
        px-4 sm:px-20 
        py-3 
        shadow-md 
        flex-wrap sm:flex-nowrap
      "
    >
      <h1
        className="
          text-lg font-semibold 
          w-full 
          text-center sm:text-left
          order-1
        "
      >
        Fastranking Board
      </h1>

      <div
        className="
          flex items-center gap-3 sm:gap-4 
          w-full sm:w-full 
          justify-end sm:justify-end 
          flex-wrap sm:flex-wrap
          order-2
          mt-3 sm:mt-0
        "
      >
        <button>
          {/* Notification bell SVG – unchanged */}
          <svg width="44" height="44" viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* ... your SVG content ... */}
          </svg>
        </button>

        <div
          className="
            flex items-center gap-2 
            order-1 sm:order-none 
            sm:w-auto 
            justify-center sm:justify-start
          "
        >
          <img
            src={avatar}
            alt="User Avatar"
            className="w-10 h-10 rounded-full border border-white"
          />
          <div className="hidden xs:block sm:block">
            <h3 className="text-[#212121] font-bold text-[16px] sm:text-[20px]">
              {displayName}
            </h3>
            <p className="text-[#696969] text-[12px] sm:text-[14px]">
              {userRole}
            </p>
          </div>
        </div>

        <button onClick={toggleSidebar}>
          <CollapseIcon />
        </button>
      </div>
    </header>
  );
};

export default Header;
