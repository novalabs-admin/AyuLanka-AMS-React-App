import React from "react";
import { Tooltip } from "react-tooltip";
import moment from "moment";
import {
  TOKEN_STATUS,
  formatActionType,
  formatEmployeeName,
  formatRescheduleDetail,
  formatLogOrigin,
  getTimelineMeta,
} from "./tokenGenerateHelpers.jsx";

// The Token Generate grid: header, summary cards, search box, token list, and the
// history tooltip shown when hovering a booked token.
const TokenBoard = ({
  selectedDate,
  setSelectedDate,
  setAppointmentData,
  refreshAppointments,
  loadingTokens,
  searchTerm,
  setSearchTerm,
  matchingTokens,
  bookedTokens,
  statusCounts,
  renderTokens,
  tokenHistoryCache,
  onSummaryCardClick,
}) => (
  <>
    {/* Page header: title, date and refresh */}
    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-4">
      <div className="d-flex align-items-center gap-3">
        <span className="d-inline-flex align-items-center justify-content-center bg-primary bg-opacity-10 text-primary rounded-3 fs-4 p-3 lh-1">
          <i className="bi bi-ticket-perforated" aria-hidden="true"></i>
        </span>
        <div className="text-start">
          <h2 className="h4 fw-semibold mb-0">Token Generate</h2>
          <div className="text-muted small">
            {selectedDate
              ? moment(selectedDate).format("dddd, MMMM D, YYYY")
              : "Select a date"}
          </div>
        </div>
      </div>
      <div className="d-flex gap-2">
        <div className="input-group">
          <span className="input-group-text bg-white">
            <i className="bi bi-calendar3" aria-hidden="true"></i>
          </span>
          <input
            type="date"
            className="form-control"
            aria-label="Token date"
            value={selectedDate}
            onChange={(e) => {
              const date = e.target.value;
              setSelectedDate(date);
              setAppointmentData((prevState) => ({
                ...prevState,
                scheduleDate: date,
              }));
            }}
          />
        </div>
        <button
          type="button"
          className="btn btn-refresh w-auto text-nowrap"
          onClick={refreshAppointments}
          disabled={loadingTokens}
        >
          <i className="bi bi-arrow-clockwise me-2" aria-hidden="true"></i>
          Refresh
        </button>
      </div>
    </div>

    {/* Summary cards, which also explain the grid colors. Booked/Issued/Follow Up/Rescheduled
        also open a popup listing the tokens behind the count; Available has no token list. */}
    <div className="row row-cols-2 row-cols-lg-5 g-3 mb-4">
      {Object.entries(TOKEN_STATUS).map(([key, status]) => {
        const clickable = key !== "free";
        return (
          <div className="col" key={key}>
            <div
              className={`card border-0 shadow-sm h-100${clickable ? " summary-card-clickable" : ""}`}
              {...(clickable
                ? {
                    role: "button",
                    tabIndex: 0,
                    onClick: () => onSummaryCardClick(key),
                    onKeyDown: (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSummaryCardClick(key);
                      }
                    },
                  }
                : {})}
            >
              <div className="card-body d-flex align-items-center gap-3">
                <span
                  className={`d-inline-flex align-items-center justify-content-center rounded-3 fs-5 p-2 lh-1 ${status.iconColor}`}
                >
                  <i className={`bi ${status.icon}`} aria-hidden="true"></i>
                </span>
                <div className="text-start">
                  <div className="fs-4 fw-bold lh-1">
                    {loadingTokens ? "-" : statusCounts[key]}
                  </div>
                  <div className="text-muted small">{status.label}</div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <div className="col">
        <div
          className="card border-0 shadow-sm h-100 summary-card-clickable"
          role="button"
          tabIndex={0}
          onClick={() => onSummaryCardClick("rescheduled")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onSummaryCardClick("rescheduled");
            }
          }}
        >
          <div className="card-body d-flex align-items-center gap-3">
            <span className="d-inline-flex align-items-center justify-content-center rounded-3 fs-5 p-2 lh-1 text-bg-info">
              <i className="bi bi-arrow-repeat" aria-hidden="true"></i>
            </span>
            <div className="text-start">
              <div className="fs-4 fw-bold lh-1">
                {loadingTokens ? "-" : statusCounts.rescheduled}
              </div>
              <div className="text-muted small">Rescheduled</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    {/* Token grid */}
    <div className="card border-0 shadow-sm">
      <div className="card-header bg-white d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 py-3">
        <div className="col-lg-6">
          <div className="input-group">
            <span className="input-group-text bg-white">
              <i className="bi bi-search text-muted" aria-hidden="true"></i>
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Search by customer name or contact number..."
              aria-label="Search by customer name or contact number"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                className="btn btn-outline-secondary w-auto"
                type="button"
                onClick={() => setSearchTerm("")}
              >
                <i className="bi bi-x-lg me-1" aria-hidden="true"></i>
                Clear
              </button>
            )}
          </div>
          {searchTerm && (
            <small className="text-muted mt-2 d-block text-start">
              Showing {matchingTokens.length} of {bookedTokens.length} tokens
            </small>
          )}
        </div>
        <div className="d-flex flex-wrap gap-3 small text-muted">
          <span>
            <span style={{ color: "blue" }} className="me-1">
              ★
            </span>
            Patient contacted
          </span>
          <span>
            <span className="badge rounded-pill text-bg-info p-1 me-1">
              <i className="bi bi-arrow-repeat" aria-hidden="true"></i>
            </span>
            Rescheduled
          </span>
        </div>
      </div>
      <div className="list-group list-group-flush rounded-bottom">
        {loadingTokens ? (
          <div role="status">
            <span className="visually-hidden">Loading Tokens...</span>
            {Array.from({ length: 6 }, (_, r) => (
              <div
                key={r}
                className="list-group-item d-flex align-items-center gap-3 px-3 py-3 placeholder-glow"
                aria-hidden="true"
              >
                <span
                  className="placeholder rounded flex-shrink-0"
                  style={{ width: "7rem" }}
                ></span>
                <span
                  className="placeholder bg-secondary bg-opacity-25 rounded-3 flex-grow-1"
                  style={{ height: "4.5rem" }}
                ></span>
              </div>
            ))}
          </div>
        ) : (
          renderTokens()
        )}
      </div>
    </div>

    <Tooltip
      id="tokenHistoryTooltip"
      arrowColor="#e9ecef"
      className="text-dark rounded-3 shadow small text-start border"
      style={{ maxWidth: 320, zIndex: 1100, backgroundColor: "#e9ecef" }}
      opacity={1}
      place="top"
      render={({ activeAnchor }) => {
        const appointmentId = activeAnchor?.getAttribute(
          "data-appointment-id",
        );
        const logs = appointmentId ? tokenHistoryCache[appointmentId] : null;
        if (!logs || logs === "loading") {
          return <div>Loading history...</div>;
        }
        if (logs.length === 0) {
          return <div>No history yet.</div>;
        }
        const reversed = [...logs].reverse();
        return (
          <div>
            {reversed.map((log, index) => {
              const meta = getTimelineMeta(log.actionType);
              const origin = formatLogOrigin(log, appointmentId);
              const isLast = index === reversed.length - 1;
              return (
                <div key={log.id} className="d-flex gap-2">
                  <div className="d-flex flex-column flex-shrink-0">
                    <span className={`badge rounded-circle p-1 ${meta.color}`}>
                      <i className={`bi ${meta.icon}`} aria-hidden="true"></i>
                    </span>
                    {!isLast && (
                      <span className="vr flex-grow-1 mx-auto"></span>
                    )}
                  </div>
                  <div className={isLast ? "" : "pb-2"}>
                    <div>
                      <strong>
                        {formatEmployeeName(log.performedByEmployee)}
                      </strong>
                      {" - "}
                      {formatActionType(log.actionType)}
                      {log.contactReason ? `: ${log.contactReason.name}` : ""}
                      {log.remark ? ` (${log.remark})` : ""}
                      {formatRescheduleDetail(log, appointmentId)}
                      {origin && (
                        <span className="badge rounded-pill bg-light text-secondary border fw-normal ms-1">
                          {origin}
                        </span>
                      )}
                    </div>
                    <div className="text-muted">
                      {moment(log.performedDate).format("YYYY-MM-DD h:mm A")}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }}
    />
  </>
);

export default TokenBoard;
