import { useEffect, useRef, useState } from "react";
import {
  Home,
  ClipboardList,
  Layers,
  PlusCircle,
  Share2,
  Folder,
  Upload,
  Users,
  Settings,
  LogOut,
  Briefcase,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import ThemeToggle from "./ThemeToggle";
import CollapseIcon from "../../src/icons/CollapseIcon";
import { useDispatch } from "react-redux";
import { logout } from "../api";
import { api, useGetProcessesFromDashboardQuery } from "../store/apiSlice";

interface SidebarProps {
  isCollapsed: boolean;
  toggleSidebar: () => void;
}

const Sidebar = ({ isCollapsed, toggleSidebar }: SidebarProps) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { data: processes = [] } = useGetProcessesFromDashboardQuery();
  const [showUploadDropdown, setShowUploadDropdown] = useState(false);
  const [showProcessDropdown, setShowProcessDropdown] = useState(false);
  const [showCumulativeDropdown, setShowCumulativeDropdown] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const processHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cumulativeHideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAuthStorage = () => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("token_type");
    localStorage.removeItem("user_email");
    dispatch(api.util.resetApiState());
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);

    try {
      let logoutMessage = "Successfully logged out";
      const response = await logout();
      if (response.ok) {
        const data = await response.json();
        if (typeof data?.message === "string" && data.message.trim()) {
          logoutMessage = data.message.trim();
        }
      }
      sessionStorage.setItem("auth_notice", logoutMessage);
    } catch (err) {
      console.error("Logout API error:", err);
      sessionStorage.setItem("auth_notice", "Successfully logged out");
    } finally {
      clearAuthStorage();
      setIsLoggingOut(false);
      navigate("/signin");
    }
  };

  return (
    <aside
      className={`fixed top-0 left-0 z-20 h-screen border-r border-gray-200 bg-white dark:bg-gray-900 dark:border-gray-800
        flex flex-col transition-all duration-300
        ${isCollapsed ? "w-[72px]" : "w-[240px]"}`}
    >
      <div className="flex items-center justify-between px-3 py-3 shrink-0">
        {!isCollapsed ? (
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-3 text-left"
          >
            <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#2C71F6]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M21 12H18.64C18.3029 11.9993 17.9753 12.109 17.7077 12.3129C17.4401 12.5167 17.2476 12.8026 17.16 13.13L15.34 19.7C15.328 19.7446 15.3021 19.7841 15.2666 19.813C15.2312 19.842 15.1881 19.8589 15.1425 19.8616C15.0969 19.8643 15.0522 19.8527 15.0136 19.8283C14.9751 19.8039 14.9447 19.7678 14.9275 19.725L10.42 6.9C10.404 6.8573 10.3745 6.8209 10.3362 6.7963C10.298 6.7717 10.2533 6.7601 10.2085 6.7632C10.1637 6.7662 10.1211 6.7838 10.0868 6.8132C10.0526 6.8425 10.0285 6.882 10.018 6.926L8.19 13.51C8.1025 13.8374 7.9109 14.1227 7.6444 14.3266C7.3779 14.5305 7.0509 14.6409 6.714 14.64H4"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <div className="text-sm font-semibold text-gray-900 dark:text-white">QC Dashboard</div>
              <div className="text-[11px] text-gray-500 dark:text-gray-300">AI Powered</div>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="w-9 h-9 mx-auto flex items-center justify-center rounded-xl bg-[#2C71F6]"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M4 12H9L11 6L15 18L17 12H20" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}

        <button
          onClick={toggleSidebar}
          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black transition"
          aria-label="Toggle sidebar"
        >
          <span className={`inline-flex transition-transform ${isCollapsed ? "rotate-180" : ""}`}>
            <CollapseIcon />
          </span>
        </button>
      </div>

      <div className="px-3 py-1.5 text-[10px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">
        {!isCollapsed && <div>Core</div>}
      </div>

      <nav className="px-2 space-y-0.5">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition
            ${isActive ? "bg-[#2C71F6] text-white" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black"}`
          }
        >
          <Home size={18} />
          {!isCollapsed && <span>Dashboard</span>}
        </NavLink>
      </nav>

      <div className="px-3 py-1.5 text-[10px] font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wider">
        {!isCollapsed && <div>Process</div>}
      </div>

      <nav className="px-2 space-y-0.5">
        <div
          className="relative"
          onMouseEnter={() => {
            if (!isCollapsed) {
              if (cumulativeHideTimeoutRef.current) {
                clearTimeout(cumulativeHideTimeoutRef.current as unknown as number);
                cumulativeHideTimeoutRef.current = null;
              }
              setShowCumulativeDropdown(true);
            }
          }}
          onMouseLeave={() => {
            cumulativeHideTimeoutRef.current = window.setTimeout(() => {
              setShowCumulativeDropdown(false);
              cumulativeHideTimeoutRef.current = null;
            }, 180);
          }}
        >
          <NavLink
            to="/allprocesscumulativdashboard"
            className={({ isActive }) =>
              `w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${isActive
                ? "bg-[#2C71F6] text-white"
                : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black"
              }`
            }
          >
            <ClipboardList size={16} />
            {!isCollapsed && <span>Cumulative Result</span>}
          </NavLink>

          {showCumulativeDropdown && !isCollapsed && (
            <div className="absolute left-full top-0 ml-1 w-56 bg-white dark:bg-gray-900 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 py-2 z-50">
              <div className="px-4 py-2 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b dark:border-gray-700">
                Select Process
              </div>
              {processes.length > 0 ? (
                processes
                  .filter((p) => p.is_active !== false)
                  .map((process) => (
                    <button
                      key={process.id}
                      onClick={() => {
                        setShowCumulativeDropdown(false);
                        navigate("/singleprocesscumulativedashboard", {
                          state: { processId: process.id, selectedProcess: process.name },
                        });
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black transition text-sm text-gray-800 dark:text-gray-200"
                    >
                      {process.name}
                    </button>
                  ))
              ) : (
                <div className="px-4 py-2.5 text-sm text-gray-500 dark:text-gray-400">
                  No processes found
                </div>
              )}
            </div>
          )}
        </div>

        <NavLink
          to="/batchlist"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition
            ${isActive ? "bg-[#2C71F6] text-white" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black"}`
          }
        >
          <Layers size={16} />
          {!isCollapsed && <span>Batches</span>}
        </NavLink>

        <NavLink
          to="/qa-jobs"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition
            ${isActive ? "bg-[#2C71F6] text-white" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black"}`
          }
        >
          <Briefcase size={16} />
          {!isCollapsed && <span>QA Jobs</span>}
        </NavLink>

        <div
          className="relative"
          onMouseEnter={() => {
            if (!isCollapsed) {
              if (processHideTimeoutRef.current) {
                clearTimeout(processHideTimeoutRef.current as unknown as number);
                processHideTimeoutRef.current = null;
              }
              setShowProcessDropdown(true);
            }
          }}
          onMouseLeave={() => {
            processHideTimeoutRef.current = window.setTimeout(() => {
              setShowProcessDropdown(false);
              processHideTimeoutRef.current = null;
            }, 180);
          }}
        >
          <NavLink
            to="/allprocesses"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition
              ${isActive ? "bg-[#2C71F6] text-white" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black"}`
            }
          >
            <PlusCircle size={16} />
            {!isCollapsed && <span>All Process</span>}
          </NavLink>

          {showProcessDropdown && !isCollapsed && (
            <div className="absolute left-full top-0 ml-1 w-56 bg-white dark:bg-gray-900 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 py-2 z-50">
              <div className="px-4 py-2 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b dark:border-gray-700">
                Processes
              </div>
              {processes.length > 0 ? (
                processes
                  .filter((p) => p.is_active !== false)
                  .map((process) => (
                    <button
                      key={process.id}
                      onClick={() => {
                        setShowProcessDropdown(false);
                        navigate("/singleprocesscumulativedashboard", {
                          state: { processId: process.id, selectedProcess: process.name },
                        });
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black transition text-sm text-gray-800 dark:text-gray-200"
                    >
                      {process.name}
                    </button>
                  ))
              ) : (
                <div className="px-4 py-2.5 text-sm text-gray-500 dark:text-gray-400">
                  No processes found
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      <div className="px-3 py-3 text-[11px] text-gray-400 dark:text-gray-500">
        {!isCollapsed && <div>File Management</div>}
      </div>

      <nav className="px-3 space-y-1">
        <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black">
          <Share2 size={16} />
          {!isCollapsed && <span>Shared Files</span>}
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black">
          <Folder size={16} />
          {!isCollapsed && <span>File Manager</span>}
        </button>

        <div
          className="relative"
          onMouseEnter={() => !isCollapsed && setShowUploadDropdown(true)}
          onMouseLeave={() => setShowUploadDropdown(false)}
        >
          <NavLink
            to="/fileupload"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition
              ${isActive ? "bg-[#2C71F6] text-white" : "text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black"}`
            }
          >
            <Upload size={16} />
            {!isCollapsed && <span>Upload Files</span>}
          </NavLink>

          {showUploadDropdown && !isCollapsed && (
            <div className="absolute left-full top-0 ml-1 w-56 bg-white dark:bg-gray-900 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 py-2 z-50">
              <div className="px-4 py-2 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b dark:border-gray-700">
                Select Process to Upload
              </div>
              {processes.length > 0 ? (
                processes
                  .filter((p) => p.is_active !== false)
                  .map((process) => (
                    <button
                      key={process.id}
                      onClick={() => {
                        setShowUploadDropdown(false);
                        navigate("/fileupload", {
                          state: {
                            selectedProcess: process.name,
                            selectedProcessId: process.id,
                          },
                        });
                      }}
                      className="w-full text-left px-4 py-2.5 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black transition text-sm text-gray-800 dark:text-gray-200"
                    >
                      {process.name}
                    </button>
                  ))
              ) : (
                <div className="px-4 py-2.5 text-sm text-gray-500 dark:text-gray-400">
                  No processes found
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      <div className="px-3 py-3 text-[11px] text-gray-400 dark:text-gray-500">
        {!isCollapsed && <div>Team Management</div>}
      </div>

      <nav className="px-3 space-y-1">
        <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black">
          <Users size={16} />
          {!isCollapsed && <span>Invite Users</span>}
        </button>
      </nav>

      <div className="mt-auto px-3 py-4 border-t border-gray-200 dark:border-gray-800 space-y-2">
        <ThemeToggle isCollapsed={isCollapsed} />
        <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black">
          <Settings size={16} />
          {!isCollapsed && <span>Settings</span>}
        </button>

        <button
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-100 dark:hover:text-black disabled:opacity-60"
        >
          <LogOut size={16} />
          {!isCollapsed && <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;

