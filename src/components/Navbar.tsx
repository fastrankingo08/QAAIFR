import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Menu } from "lucide-react";
import { avatar } from "../assets/assets";
import { useGetDashboardQuery } from "../store/apiSlice";
import type { AlertItem } from "../store/apiSlice";

interface NavbarProps {
  toggleSidebar: () => void;
}

const Navbar = ({ toggleSidebar }: NavbarProps) => {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("Guest (loading...)");
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const { data: dashboardData } = useGetDashboardQuery();
  const alerts: AlertItem[] = dashboardData?.alerts ?? [];

  useEffect(() => {
    const savedEmail = localStorage.getItem("user_email");
    if (savedEmail) {
      const namePart = savedEmail.split("@")[0];
      setDisplayName(namePart.charAt(0).toUpperCase() + namePart.slice(1));
    }
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const userRole = "General Manager";

  return (
    <header className="w-full bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-10">
      <div className="min-h-[56px] px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={toggleSidebar}
            className="p-2 -ml-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400 lg:hidden"
            aria-label="Toggle menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#2C71F6] shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                <path
                  d="M21 12H18.64C18.3029 11.9993 17.9753 12.109 17.7077 12.3129C17.4401 12.5167 17.2476 12.8026 17.16 13.13L15.34 19.7C15.328 19.7446 15.3021 19.7841 15.2666 19.813C15.2312 19.842 15.1881 19.8589 15.1425 19.8616C15.0969 19.8643 15.0522 19.8527 15.0136 19.8283C14.9751 19.8039 14.9447 19.7678 14.9275 19.725L10.42 6.9C10.404 6.8573 10.3745 6.8209 10.3362 6.7963C10.298 6.7717 10.2533 6.7601 10.2085 6.7632C10.1637 6.7662 10.1211 6.7838 10.0868 6.8132C10.0526 6.8425 10.0285 6.882 10.018 6.926L8.19 13.51C8.1025 13.8374 7.9109 14.1227 7.6444 14.3266C7.3779 14.5305 7.0509 14.6409 6.714 14.64H4"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="hidden sm:block min-w-0">
              <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">QC Dashboard</div>
              <div className="text-[10px] text-gray-500 dark:text-gray-400">AI Powered</div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setShowNotifications((p) => !p)}
              className={`relative p-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition ${showNotifications ? "bg-gray-100 dark:bg-gray-800" : ""}`}
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              {alerts.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 max-h-[360px] rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/50">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Notifications</h3>
                  {alerts.length > 0 && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{alerts.length} alert{alerts.length !== 1 ? "s" : ""}</p>
                  )}
                </div>
                <div className="max-h-[280px] overflow-y-auto">
                  {alerts.length > 0 ? (
                    alerts.map((alert, i) => {
                      const isCritical = alert.severity === "critical";
                      const isWarning = alert.severity === "warning" || !alert.severity;
                      return (
                        <div
                          key={i}
                          className={`flex items-start gap-3 px-4 py-3 border-b border-gray-100 dark:border-gray-800 last:border-0 ${
                            isCritical ? "bg-red-50/50 dark:bg-red-950/20" : isWarning ? "bg-amber-50/50 dark:bg-amber-950/20" : "bg-blue-50/50 dark:bg-blue-950/20"
                          }`}
                        >
                          <Bell className={`w-4 h-4 shrink-0 mt-0.5 ${isCritical ? "text-red-500" : isWarning ? "text-amber-500" : "text-blue-500"}`} />
                          <div className="min-w-0 flex-1">
                            <p className={`text-sm font-medium ${isCritical ? "text-red-800 dark:text-red-200" : isWarning ? "text-amber-800 dark:text-amber-200" : "text-blue-800 dark:text-blue-200"}`}>
                              {alert.message}
                              {alert.process_name && (
                                <span className="text-gray-600 dark:text-gray-400 font-normal"> · {alert.process_name}</span>
                              )}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">
                      No notifications
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pl-2 border-l border-gray-200 dark:border-gray-700">
            <img src={avatar} alt="" className="w-8 h-8 rounded-full shrink-0" />
            <div className="hidden sm:block min-w-0">
              <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{displayName}</div>
              <div className="text-[10px] text-gray-500 dark:text-gray-400">{userRole}</div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;

