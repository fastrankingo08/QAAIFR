import { useState, useRef } from "react";
import { FileText, Upload, FileBarChart, LogOut, Settings } from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import ThemeToggle from "./ThemeToggle";
import { logout } from "../api";
import { api, useGetProcessesFromDashboardQuery } from "../store/apiSlice";

// Your custom icons
import { DashboardIcon } from "../../src/icons/DashboardIcon";
import { ReportIcon } from "../../src/icons/ReportIcon";

interface SidenavProps {
  isCollapsed: boolean;
  toggleSidebar: () => void;
}

const Sidenav = ({ isCollapsed, toggleSidebar }: SidenavProps) => {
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
      className={`fixed top-0 left-0 z-20 h-screen transition-all duration-300 flex flex-col
        bg-white dark:bg-gradient-to-b dark:from-gray-950 dark:to-gray-900
        border-r border-gray-200 dark:border-gray-800
        shadow-xl
        ${isCollapsed ? "w-[72px]" : "w-[280px]"}
      `}
    >
      {/* Header / Logo */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-gray-200 dark:border-gray-800">
        {!isCollapsed ? (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex-shrink-0">
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 14C0 6.26801 6.26801 0 14 0H26C33.732 0 40 6.26801 40 14V26C40 33.732 33.732 40 26 40H14C6.26801 40 0 33.732 0 26V14Z" fill="#2C71F6" />
                <g clipPath="url(#clip0_194_7117)">
                  <path d="M28.3333 19.9998H26.2666C25.9024 19.9991 25.548 20.1176 25.2576 20.3373C24.9671 20.557 24.7566 20.8658 24.6583 21.2165L22.7 28.1832C22.6873 28.2264 22.661 28.2645 22.625 28.2915C22.5889 28.3186 22.545 28.3332 22.5 28.3332C22.4549 28.3332 22.411 28.3186 22.375 28.2915C22.3389 28.2645 22.3126 28.2264 22.3 28.1832L17.7 11.8165C17.6873 11.7732 17.661 11.7352 17.625 11.7082C17.5889 11.6811 17.545 11.6665 17.5 11.6665C17.4549 11.6665 17.411 11.6811 17.375 11.7082C17.3389 11.7352 17.3126 11.7732 17.3 11.8165L15.3416 18.7832C15.2437 19.1325 15.0344 19.4403 14.7457 19.6598C14.4569 19.8794 14.1044 19.9988 13.7416 19.9998H11.6666"
                    stroke="white" strokeWidth="1.66667" strokeLinecap="round" strokeLinejoin="round" />
                </g>
                <defs>
                  <clipPath id="clip0_194_7117">
                    <rect width="20" height="20" fill="white" transform="translate(10 10)" />
                  </clipPath>
                </defs>
              </svg>
            </div>
            <div>
              <h1 className="font-semibold text-lg text-gray-900 dark:text-gray-100">QC Dashboard</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">AI Powered</p>
            </div>
          </div>
        ) : (
          <div className="w-8 h-8 mx-auto">
            <svg width="32" height="32" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M0 14C0 6.26801 6.26801 0 14 0H26C33.732 0 40 6.26801 40 14V26C40 33.732 33.732 40 26 40H14C6.26801 40 0 33.732 0 26V14Z" fill="#2C71F6" />
            </svg>
          </div>
        )}

        <button
          onClick={toggleSidebar}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition"
        >
          <svg width="24" height="24" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M8 0.5H20C24.1421 0.5 27.5 3.85786 27.5 8V20C27.5 24.1421 24.1421 27.5 20 27.5H8C3.85786 27.5 0.5 24.1421 0.5 20V8C0.5 3.85786 3.85786 0.5 8 0.5Z" fill="#F8F9FB" />
            <path d="M8 0.5H20C24.1421 0.5 27.5 3.85786 27.5 8V20C27.5 24.1421 24.1421 27.5 20 27.5H8C3.85786 27.5 0.5 24.1421 0.5 20V8C0.5 3.85786 3.85786 0.5 8 0.5Z" stroke="#C3C3C5" />
            <path d="M13.5833 19C13.5833 19 8.58332 15.3176 8.58331 14C8.5833 12.6823 13.5833 9 13.5833 9" stroke="#49494A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M19.4167 19C19.4167 19 14.4167 15.3176 14.4167 14C14.4167 12.6823 19.4167 9 19.4167 9" stroke="#49494A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {/* AI Status Indicator */}
      {!isCollapsed && (
        <div className="mx-5 mt-5 mb-2 p-3.5 rounded-xl border border-green-500/20 dark:border-green-600/30 bg-gradient-to-r from-green-50/60 to-blue-50/40 dark:from-gray-800/40 dark:to-gray-800/30">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
            <span className="text-sm font-medium text-green-700 dark:text-green-400">AI Online & Ready</span>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-6">
        {!isCollapsed && <div className="sidebar-section-label">Main</div>}
        <nav className="space-y-1">
          {[
            { name: "Dashboard", icon: DashboardIcon, path: "/dashboard" },
            { name: "Process", icon: FileBarChart, path: "/process" },
            { name: "Batches", icon: FileText, path: "/batchlist" },
            { name: "Cumulative Result", icon: ReportIcon, path: "/allprocesscumulativdashboard" },
          ].map((item) => {
            if (item.name === "Process") {
              return (
                <div
                  key={item.path}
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
                    to={item.path}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-2.5 rounded-lg text-[15px] font-medium transition-all duration-200 group
                      ${isActive
                        ? "bg-blue-600/10 text-blue-700 dark:bg-blue-600/20 dark:text-blue-400 border border-blue-500/30 shadow-sm"
                        : "text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-800/60"
                      }`
                    }
                  >
                    <item.icon size={20} className="flex-shrink-0" />
                    {!isCollapsed && <span>{item.name}</span>}
                  </NavLink>

                  {showProcessDropdown && !isCollapsed && (
                    <div className="absolute left-0 top-full mt-1 w-64 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 py-2 z-50 animate-fade-in">
                      <div className="px-4 py-2.5 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b dark:border-gray-700">
                        Processes
                      </div>
                      {processes.length > 0 ? (
                        processes.filter((p) => p.is_active !== false).map((process) => (
                          <button
                            key={process.id}
                            onClick={() => {
                              setShowProcessDropdown(false);
                              navigate("/singleprocesscumulativedashboard", { state: { processId: process.id, selectedProcess: process.name } });
                            }}
                            className="w-full text-left px-5 py-3 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition flex items-center gap-3 text-gray-800 dark:text-gray-200"
                          >
                            <FileBarChart size={16} />
                            {process.name}
                          </button>
                        ))
                      ) : (
                        <div className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">No processes found</div>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            if (item.name === "Cumulative Result") {
              return (
                <div
                  key={item.path}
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
                    to={item.path}
                    className={({ isActive }) =>
                      `w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-[15px] font-medium transition-all duration-200 group ${isActive
                        ? "bg-blue-600/10 text-blue-700 dark:bg-blue-600/20 dark:text-blue-400 border border-blue-500/30 shadow-sm"
                        : "text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-800/60"
                      }`
                    }
                  >
                    <item.icon size={20} className="flex-shrink-0" />
                    {!isCollapsed && <span>{item.name}</span>}
                  </NavLink>

                  {showCumulativeDropdown && !isCollapsed && (
                    <div className="absolute left-0 top-full mt-1 w-64 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 py-2 z-50 animate-fade-in">
                      <div className="px-4 py-2.5 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b dark:border-gray-700">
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
                              className="w-full text-left px-5 py-3 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition flex items-center gap-3 text-gray-800 dark:text-gray-200"
                            >
                              <FileBarChart size={16} />
                              {process.name}
                            </button>
                          ))
                      ) : (
                        <div className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">No processes found</div>
                      )}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 py-2.5 rounded-lg text-[15px] font-medium transition-all duration-200 group
                  ${isActive
                    ? "bg-blue-600/10 text-blue-700 dark:bg-blue-600/20 dark:text-blue-400 border border-blue-500/30 shadow-sm"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-800/60"
                  }`
                }
              >
                <item.icon size={20} className="flex-shrink-0" />
                {!isCollapsed && <span>{item.name}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Setup & Files – with Upload Dropdown */}
        {!isCollapsed && <div className="sidebar-section-label mt-6">Setup & Files</div>}
        <nav className="space-y-1 relative">
          {/* Register Process */}
          {/* <NavLink
            to="/register-process"
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-2.5 rounded-lg text-[15px] font-medium transition-all duration-200 group
              ${isActive
                ? "bg-blue-600/10 text-blue-700 dark:bg-blue-600/20 dark:text-blue-400 border border-blue-500/30"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-800/60"
              }`
            }
          >
            <Plus size={20} className="flex-shrink-0" />
            {!isCollapsed && <span>Register Process</span>}
          </NavLink> */}

          {/* Upload Files with Hover Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => !isCollapsed && setShowUploadDropdown(true)}
            onMouseLeave={() => setShowUploadDropdown(false)}
          >
            <NavLink
              to="/fileupload"
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg text-[15px] font-medium transition-all duration-200 group
                ${isActive
                  ? "bg-blue-600/10 text-blue-700 dark:bg-blue-600/20 dark:text-blue-400 border border-blue-500/30"
                  : "text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-800/60"
                }`
              }
            >
              <div className="flex items-center gap-3">
                <Upload size={20} className="flex-shrink-0" />
                {!isCollapsed && <span>Upload Files</span>}
              </div>
              {!isCollapsed && (
                <span className="text-xs font-semibold px-2 py-0.5 bg-blue-500/20 text-blue-700 dark:bg-blue-600/30 dark:text-blue-300 rounded-full">
                  new
                </span>
              )}
            </NavLink>

            {/* Dropdown on hover */}
            {showUploadDropdown && !isCollapsed && (
              <div
                className="absolute left-0 top-full mt-1 w-64 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 py-2 z-50 animate-fade-in"
              >
                <div className="px-4 py-2.5 text-xs uppercase font-semibold text-gray-500 dark:text-gray-400 border-b dark:border-gray-700">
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
                        className="w-full text-left px-5 py-3 hover:bg-blue-50 dark:hover:bg-blue-950/30 transition flex items-center gap-3 text-gray-800 dark:text-gray-200"
                      >
                        <Upload size={18} />
                        {process.name}
                      </button>
                    ))
                ) : (
                  <div className="px-5 py-3 text-sm text-gray-500 dark:text-gray-400">
                    No processes found
                  </div>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Team Section */}
        {/* {!isCollapsed && <div className="sidebar-section-label mt-6">Team</div>}
        <nav className="space-y-1">
          <NavLink
            to="/invite-user"
            className={({ isActive }) =>
              `flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg text-[15px] font-medium transition-all duration-200 group
              ${isActive
                ? "bg-blue-600/10 text-blue-700 dark:bg-blue-600/20 dark:text-blue-400 border border-blue-500/30"
                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100/80 dark:hover:bg-gray-800/60"
              }`
            }
          >
            <div className="flex items-center gap-3">
              <UserPlus size={20} className="flex-shrink-0" />
              {!isCollapsed && <span>Invite User</span>}
            </div>
            {!isCollapsed && (
              <span className="text-xs font-semibold px-2 py-0.5 bg-amber-500/20 text-amber-700 dark:bg-amber-600/30 dark:text-amber-400 rounded-full">
                new
              </span>
            )}
          </NavLink>
        </nav> */}
      </div>

      {/* Footer */}
      <div className="px-5 py-6 border-t border-gray-200 dark:border-gray-800 mt-auto space-y-5 text-sm">
        {/* {!isCollapsed && (
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
              <Users size={14} /> Team Capacity
            </div>
            <div className="flex justify-between text-gray-700 dark:text-gray-300">
              <span>Team Members</span>
              <span className="font-semibold text-blue-600 dark:text-blue-400">6 / 10</span>
            </div>
            <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div className="h-full w-[60%] bg-gradient-to-r from-blue-500 to-blue-600 rounded-full" />
            </div>
            <div className="text-xs text-gray-500">60% used</div>
          </div>
        )} */}

        {/* {!isCollapsed && (
          <div className="p-4 rounded-lg border border-blue-500/20 bg-gradient-to-br from-blue-50/40 to-indigo-50/30 dark:from-gray-800/50 dark:to-gray-800/30">
            <div className="font-semibold text-blue-700 dark:text-blue-300 mb-2.5">Professional Plan</div>
            <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-400">
              <li className="flex items-center gap-1.5">
                <span className="text-green-500 font-bold">✓</span> 10 Team Members
              </li>
              <li className="flex items-center gap-1.5">
                <span className="text-green-500 font-bold">✓</span> 5,000 Min / Month
              </li>
              <li className="flex items-center gap-1.5">
                <span className="text-green-500 font-bold">✓</span> Unlimited Batches
              </li>
            </ul>
          </div>
        )} */}

        {/* {!isCollapsed && (
          <div className="space-y-2">
            <button className="w-full py-2.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-lg hover:shadow-md hover:brightness-105 transition">
              ⬆️ Upgrade Plan
            </button>
            <button className="w-full py-2 px-4 border border-gray-300 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition">
              📈 Usage Report
            </button>
          </div>
        )} */}

        <div className="pt-3 space-y-3 border-t border-gray-200 dark:border-gray-800">
          <ThemeToggle isCollapsed={isCollapsed} />

          <NavLink
            to="/settings"
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition"
          >
            <Settings size={18} />
            {!isCollapsed && <span>Settings</span>}
          </NavLink>

          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition disabled:opacity-60"
          >
            <LogOut size={18} />
            {!isCollapsed && <span>{isLoggingOut ? "Logging out..." : "Logout"}</span>}
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidenav;

