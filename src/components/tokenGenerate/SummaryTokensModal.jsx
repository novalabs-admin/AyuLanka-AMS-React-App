import React, { useEffect, useState } from "react";
import Modal from "react-modal";
import moment from "moment";

const formatTime = (time) => moment(time, "HH:mm:ss").format("h:mm A");

// Lists the tokens behind a Token Generate summary card (token no, patient, time),
// opened by clicking the card. `icon` and `iconColor` are optional and take the card's
// own values from TOKEN_STATUS, so the modal matches the card that opened it.
const SummaryTokensModal = ({
  isOpen,
  onClose,
  title,
  tokens,
  icon = "bi-ticket-perforated",
  iconColor = "text-bg-secondary",
}) => {
  const [search, setSearch] = useState("");

  // Start with an empty search each time the modal opens
  useEffect(() => {
    if (isOpen) setSearch("");
  }, [isOpen]);

  const sorted = [...tokens].sort(
    (a, b) => Number(a.tokenNo) - Number(b.tokenNo),
  );
  const term = search.trim().toLowerCase();
  const visible = term
    ? sorted.filter(
        (t) =>
          String(t.tokenNo).includes(term) ||
          t.customerName?.toLowerCase().includes(term) ||
          t.contactNo?.includes(term),
      )
    : sorted;
  // Available tokens have no patient or time, so show them as a compact set of numbers
  const numbersOnly = tokens.every((t) => !t.customerName && !t.fromTime);

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onClose}
      className="Modal custom-modal rounded-4"
      style={{ content: { maxWidth: 560, outline: "none" } }}
      closeTimeoutMS={300}
      overlayClassName="Overlay"
      contentLabel={title}
    >
      <div className="modal-dialog m-0 mw-100">
        <div
          className="modal-content custom-modal-content d-flex flex-column w-100 p-0 border-0 overflow-hidden text-start"
          style={{ maxHeight: "80vh" }}
        >
          <div className="modal-header custom-modal-header d-flex align-items-center gap-3 flex-shrink-0 px-3 py-3">
            <span
              className={`d-inline-flex align-items-center justify-content-center rounded-3 fs-5 p-2 lh-1 ${iconColor}`}
            >
              <i className={`bi ${icon}`} aria-hidden="true"></i>
            </span>
            <div className="me-auto">
              <h5 className="modal-title m-0 fs-5 fw-semibold lh-sm">
                {title}
              </h5>
              <div className="text-muted small">
                {tokens.length} {tokens.length === 1 ? "token" : "tokens"}
              </div>
            </div>
            <button
              type="button"
              className="btn-close m-0"
              aria-label="Close"
              onClick={onClose}
            ></button>
          </div>

          {/* Outside .modal-body, whose CSS restyles every input inside it */}
          {tokens.length > 0 && (
            <div className="px-3 py-3 border-bottom flex-shrink-0">
              <div className="input-group">
                <span className="input-group-text bg-white">
                  <i className="bi bi-search text-muted" aria-hidden="true"></i>
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder={
                    numbersOnly
                      ? "Search by token number..."
                      : "Search by token, name or contact number..."
                  }
                  aria-label="Search tokens"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary w-auto"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                  >
                    <i className="bi bi-x-lg" aria-hidden="true"></i>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="modal-body flex-grow-1 overflow-auto p-0">
            {visible.length === 0 ? (
              <div className="text-center text-muted px-3 py-5">
                <i
                  className={`bi ${term ? "bi-search" : "bi-inbox"} fs-1 d-block mb-2`}
                  aria-hidden="true"
                ></i>
                {term
                  ? `No tokens match "${search.trim()}"`
                  : "No tokens in this category."}
              </div>
            ) : numbersOnly ? (
              <div
                className="d-grid gap-2 p-3"
                style={{
                  gridTemplateColumns:
                    "repeat(auto-fill, minmax(3.25rem, 1fr))",
                }}
              >
                {visible.map((t) => (
                  <span
                    key={t.tokenNo}
                    className="bg-light border rounded-3 text-center text-secondary fw-bold py-2"
                  >
                    {t.tokenNo}
                  </span>
                ))}
              </div>
            ) : (
              <ul className="list-group list-group-flush">
                {visible.map((t) => (
                  <li
                    key={t.id ?? t.tokenNo}
                    className="list-group-item d-flex align-items-center gap-3 px-3 py-2"
                  >
                    <span
                      className={`d-inline-flex align-items-center justify-content-center flex-shrink-0 rounded-3 fw-bold ${iconColor}`}
                      style={{ width: "2.75rem", height: "2.75rem" }}
                    >
                      {t.tokenNo}
                    </span>
                    {/* minWidth 0 lets a long name truncate inside the flex row */}
                    <div className="flex-grow-1" style={{ minWidth: 0 }}>
                      <div className="fw-semibold text-truncate">
                        {t.customerName || "-"}
                      </div>
                      {t.contactNo && (
                        <div className="text-muted small">
                          <i
                            className="bi bi-telephone me-1"
                            aria-hidden="true"
                          ></i>
                          {t.contactNo}
                        </div>
                      )}
                    </div>
                    <div className="text-end flex-shrink-0">
                      <div className="small text-nowrap">
                        <i
                          className="bi bi-clock text-muted me-1"
                          aria-hidden="true"
                        ></i>
                        {t.fromTime ? formatTime(t.fromTime) : "-"}
                      </div>
                      {t.chitNo && (
                        <span className="badge bg-light text-secondary border fw-normal">
                          Chit: {t.chitNo}
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default SummaryTokensModal;
