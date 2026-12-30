import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FaChartBar,
  FaCalendarCheck,
  FaCalendarPlus,
  FaClipboardList,
  FaCrown,
  FaFileUpload,
  FaSignOutAlt,
  FaSpa,
  FaStethoscope,
  FaTicketAlt,
  FaUmbrellaBeach,
  FaUserMd,
  FaUsers,
} from "react-icons/fa";
import "./sideBar.css";
import logo from "../../assets/images/ayu_lanka_logo.png";

// Child paths for each collapsible menu group
const MENU_PATHS = {
  user: ["/user"],
  leaves: ["/apply-leave"],
  attendance: ["/attendance-upload"],
  roster: [
    "/employee-roster",
    "/update-roster",
    "/approve-roster",
    "/view-roster",
    "/change-dayoff",
    "/approve-dayoff",
    "/change-shift",
    "/approve-shift",
  ],
  report: [
    "/appointment-report",
    "/unlinked-appointment-report",
    "/appointment-completion-rate-report",
    "/deleted-appointment-report",
    "/staff-appointment-summary-report",
    "/staff-treatment-summary-report",
    "/appointment-log-report",
    "/customer-profile",
  ],
};

// Below this width the menu lies over the page instead of beside it (matches sideBar.css)
const isNarrowScreen = () => window.innerWidth <= 1024;
const STORAGE_KEY = "sidebarOpen";

const Sidebar = () => {
  const location = useLocation();
  const pathname = location.pathname;

  // Manual open/close override per menu group
  const [menuState, setMenuState] = useState({
    user: false,
    leaves: false,
    attendance: false,
    roster: false,
    report: false,
  });

  // Beside the page it starts as the user left it; over the page it starts closed
  const [isOpen, setIsOpen] = useState(
    () => !isNarrowScreen() && localStorage.getItem(STORAGE_KEY) !== "false",
  );

  useEffect(() => {
    document.body.classList.toggle("sidebar-closed", !isOpen);
    // Calendars and charts only re-measure on a window resize, so send one once the slide has finished
    const timer = setTimeout(() => window.dispatchEvent(new Event("resize")), 300);
    return () => clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => () => document.body.classList.remove("sidebar-closed"), []);

  // Over the page, the menu gets out of the way once a page is chosen
  useEffect(() => {
    if (isNarrowScreen()) setIsOpen(false);
  }, [pathname]);

  const designationCode = sessionStorage.getItem("designationCode");
  const fullName = sessionStorage.getItem("fullName") || "";
  const companyCode = sessionStorage.getItem("companyCode") || "";

  // A group is open if the user manually opened it OR the current page lives inside it.
  // Never on the icon strip: there is no room for the entries there.
  const isGroupOpen = (group) =>
    isOpen && (menuState[group] || (MENU_PATHS[group]?.includes(pathname) ?? false));

  const toggleMenu = (group) => {
    if (!isOpen) {
      setIsOpen(true);
      setMenuState((prev) => ({ ...prev, [group]: true }));
      return;
    }
    setMenuState((prev) => ({ ...prev, [group]: !isGroupOpen(group) }));
  };

  const toggleSidebar = () => {
    setIsOpen(!isOpen);
    if (!isNarrowScreen()) localStorage.setItem(STORAGE_KEY, String(!isOpen));
  };

  // Returns className string for a <Link> — 'active-link' when it matches current path
  const linkClass = (path) => (pathname === path ? "active-link" : "");

  // Hover label for when only the icons are showing
  const tip = (label) => (isOpen ? undefined : label);

  return (
    <>
      <nav className={`sidebar ${isOpen ? "open" : "closed"}`} aria-label="Main menu">
        <div className="sidebar-brand">
          <img src={logo} alt="Ayu Lanka" className="sidebar-logo" />
          <div className="sidebar-brand-info">
            <span className="sidebar-company-badge">{companyCode}</span>
            <span className="sidebar-username">{fullName}</span>
          </div>
        </div>
        <div className="sidebar-divider" />

        <ul>
          {(designationCode === "SAD" || designationCode === "AD") && (
            <>
              <li className={isGroupOpen("user") ? "active" : ""}>
                <span
                  className={MENU_PATHS.user.includes(pathname) ? "has-current" : ""}
                  onClick={() => toggleMenu("user")}
                  title={tip("User")}
                >
                  <FaUsers className="menu-icon" />
                  <span className="menu-text">User</span>
                </span>
                {isGroupOpen("user") && (
                  <ul>
                    <li>
                      <Link className={linkClass("/user")} to="/user">
                        Create/Update Users
                      </Link>
                    </li>
                  </ul>
                )}
              </li>
              <li className={isGroupOpen("leaves") ? "active" : ""}>
                <span
                  className={MENU_PATHS.leaves.includes(pathname) ? "has-current" : ""}
                  onClick={() => toggleMenu("leaves")}
                  title={tip("Leaves")}
                >
                  <FaUmbrellaBeach className="menu-icon" />
                  <span className="menu-text">Leaves</span>
                </span>
                {isGroupOpen("leaves") && (
                  <ul>
                    <li>
                      <Link
                        className={linkClass("/apply-leave")}
                        to="/apply-leave"
                      >
                        Create/Update/Delete Leaves
                      </Link>
                    </li>
                  </ul>
                )}
              </li>
              <li className={isGroupOpen("attendance") ? "active" : ""}>
                <span
                  className={MENU_PATHS.attendance.includes(pathname) ? "has-current" : ""}
                  onClick={() => toggleMenu("attendance")}
                  title={tip("Attendance Upload")}
                >
                  <FaFileUpload className="menu-icon" />
                  <span className="menu-text">Attendance Upload</span>
                </span>
                {isGroupOpen("attendance") && (
                  <ul>
                    <li>
                      <Link
                        className={linkClass("/attendance-upload")}
                        to="/attendance-upload"
                      >
                        Upload
                      </Link>
                    </li>
                  </ul>
                )}
              </li>
              <li className={isGroupOpen("roster") ? "active" : ""}>
                <span
                  className={MENU_PATHS.roster.includes(pathname) ? "has-current" : ""}
                  onClick={() => toggleMenu("roster")}
                  title={tip("Roster")}
                >
                  <FaClipboardList className="menu-icon" />
                  <span className="menu-text">Roster</span>
                </span>
                {isGroupOpen("roster") && (
                  <ul>
                    <li>
                      <Link
                        className={linkClass("/employee-roster")}
                        to="/employee-roster"
                      >
                        Create Roster
                      </Link>
                    </li>
                    <li>
                      <Link
                        className={linkClass("/update-roster")}
                        to="/update-roster"
                      >
                        Update Roster
                      </Link>
                    </li>
                    {designationCode === "SAD" && (
                      <li>
                        <Link
                          className={linkClass("/approve-roster")}
                          to="/approve-roster"
                        >
                          Approve Roster
                        </Link>
                      </li>
                    )}
                    <li>
                      <Link
                        className={linkClass("/view-roster")}
                        to="/view-roster"
                      >
                        View Roster
                      </Link>
                    </li>
                    <li>
                      <Link
                        className={linkClass("/change-dayoff")}
                        to="/change-dayoff"
                      >
                        Change Day Off
                      </Link>
                    </li>
                    {designationCode === "SAD" && (
                      <li>
                        <Link
                          className={linkClass("/approve-dayoff")}
                          to="/approve-dayoff"
                        >
                          Approve Change Day Off
                        </Link>
                      </li>
                    )}
                    <li>
                      <Link
                        className={linkClass("/change-shift")}
                        to="/change-shift"
                      >
                        Change Shift
                      </Link>
                    </li>
                    {designationCode === "SAD" && (
                      <li>
                        <Link
                          className={linkClass("/approve-shift")}
                          to="/approve-shift"
                        >
                          Approve Change Shift
                        </Link>
                      </li>
                    )}
                  </ul>
                )}
              </li>
              <li>
                <Link
                  title={tip("Treatment Types")}
                  className={linkClass("/treatment-types")}
                  to="/treatment-types"
                >
                  <FaSpa className="menu-icon" />
                  <span className="menu-text">Treatment Types</span>
                </Link>
              </li>
            </>
          )}

          {(designationCode === "SAD" ||
            designationCode === "AD" ||
            designationCode === "ADT" ||
            designationCode === "MA" ||
            designationCode === "RP") && (
            <li className={isGroupOpen("report") ? "active" : ""}>
              <span
                  className={MENU_PATHS.report.includes(pathname) ? "has-current" : ""}
                  onClick={() => toggleMenu("report")}
                  title={tip("Reports")}
                >
                  <FaChartBar className="menu-icon" />
                  <span className="menu-text">Reports</span>
                </span>
              {isGroupOpen("report") && (
                <ul>
                  <li>
                    <Link
                      className={linkClass("/appointment-report")}
                      to="/appointment-report"
                    >
                      Appointment Report
                    </Link>
                  </li>
                  <li>
                    <Link
                      className={linkClass("/unlinked-appointment-report")}
                      to="/unlinked-appointment-report"
                    >
                      Appointments Missing Next Visit Report
                    </Link>
                  </li>
                  <li>
                    <Link
                      className={linkClass(
                        "/appointment-completion-rate-report",
                      )}
                      to="/appointment-completion-rate-report"
                    >
                      Appointment Completion Rate Report
                    </Link>
                  </li>
                  <li>
                    <Link
                      className={linkClass("/deleted-appointment-report")}
                      to="/deleted-appointment-report"
                    >
                      Deleted Appointment Report
                    </Link>
                  </li>
                  <li>
                    <Link
                      className={linkClass("/staff-appointment-summary-report")}
                      to="/staff-appointment-summary-report"
                    >
                      Staff Wise Appointment Summary Report
                    </Link>
                  </li>
                  <li>
                    <Link
                      className={linkClass("/staff-treatment-summary-report")}
                      to="/staff-treatment-summary-report"
                    >
                      Staff Wise Treatment Summary Report
                    </Link>
                  </li>
                  <li>
                    <Link
                      className={linkClass("/appointment-log-report")}
                      to="/appointment-log-report"
                    >
                      Appointment Log Report
                    </Link>
                  </li>
                  <li>
                    <Link
                      className={linkClass("/customer-profile")}
                      to="/customer-profile"
                    >
                      Customer Profile
                    </Link>
                  </li>
                </ul>
              )}
            </li>
          )}

          {(designationCode === "SAD" ||
            designationCode === "AD" ||
            designationCode === "RP" ||
            designationCode === "MA" ||
            designationCode === "ADT") && (
            <>
              <li>
                <Link
                  title={tip("Token Generate")}
                  className={linkClass("/token-generate")}
                  to="/token-generate"
                >
                  <FaTicketAlt className="menu-icon" />
                  <span className="menu-text">Token Generate</span>
                </Link>
              </li>
              <li>
                <Link
                  title={tip("Appointment Scheduler - Elite Care")}
                  className={linkClass("/appoinment-schedular-elitecare")}
                  to="/appoinment-schedular-elitecare"
                >
                  <FaCrown className="menu-icon" />
                  <span className="menu-text">Appointment Scheduler - Elite Care</span>
                </Link>
              </li>
              <li>
                <Link
                  title={tip("Appointment Scheduler - Prime Care")}
                  className={linkClass("/appoinment-schedular-primecare")}
                  to="/appoinment-schedular-primecare"
                >
                  <FaCalendarCheck className="menu-icon" />
                  <span className="menu-text">Appointment Scheduler - Prime Care</span>
                </Link>
              </li>
              <li>
                <Link
                  title={tip("Doctor Sessions (Channeling)")}
                  className={linkClass("/doctor-sessions")}
                  to="/doctor-sessions"
                >
                  <FaUserMd className="menu-icon" />
                  <span className="menu-text">Doctor Sessions (Channeling)</span>
                </Link>
              </li>
              <li>
                <Link
                  title={tip("Channeling Appointments")}
                  className={linkClass("/channeling")} to="/channeling">
                  <FaStethoscope className="menu-icon" />
                  <span className="menu-text">Channeling Appointments</span>
                </Link>
              </li>
              <li>
                <Link
                  title={tip("Appointment Scheduler - Channeling")}
                  className={linkClass(
                    "/appoinment-schedular-doctorechanneling",
                  )}
                  to="/appoinment-schedular-doctorechanneling"
                >
                  <FaCalendarPlus className="menu-icon" />
                  <span className="menu-text">Appointment Scheduler - Channeling</span>
                </Link>
              </li>
            </>
          )}
        </ul>

        <div className="logout">
          <FaSignOutAlt className="menu-icon" />
          <Link to="/logout" title={tip("Logout")}>
            <span className="menu-text">Logout</span>
          </Link>
        </div>
      </nav>
      <button
        type="button"
        className={`sidebar-toggle ${isOpen ? "is-open" : ""}`}
        onClick={toggleSidebar}
        aria-label={isOpen ? "Hide menu" : "Show menu"}
        aria-expanded={isOpen}
        title={isOpen ? "Hide menu" : "Show menu"}
      >
        {/* three lines when the menu is shrunk, an arrow back when it is open (see the CSS) */}
        <span className="burger" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </button>
    </>
  );
};

export default Sidebar;
