import React, { useState } from "react";
import * as XLSX from "xlsx";
import moment from "moment";
import "./appointmentLogReport.css";
import { fetchAppointmentLogsByDateRange } from "../../../services/appointmentSchedulerApi";
import {
  formatActionType,
  formatEmployeeName,
} from "../../tokenGenerate/tokenGenerateHelpers.jsx";
import SkeletonTable from "../../common/SkeletonTable";
import EmptyState from "../../common/EmptyState";

const AppointmentLogReport = () => {
  const [logs, setLogs] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetched, setFetched] = useState(false);

  const fetchLogs = async () => {
    if (!startDate || !endDate) {
      alert("Please select both start and end dates.");
      return;
    }
    setLoading(true);
    setFetched(false);
    try {
      const data = await fetchAppointmentLogsByDateRange(startDate, endDate);
      setLogs(data);
    } catch (error) {
      console.error("Error fetching appointment logs:", error);
    } finally {
      setLoading(false);
      setFetched(true);
    }
  };

  const filteredLogs = logs.filter((log) => {
    const term = searchTerm.toLowerCase();
    return (
      (log.fromCustomerName &&
        log.fromCustomerName.toLowerCase().includes(term)) ||
      (log.fromTokenNo && String(log.fromTokenNo).includes(searchTerm)) ||
      formatActionType(log.actionType)?.toLowerCase().includes(term) ||
      (log.remark && log.remark.toLowerCase().includes(term)) ||
      formatEmployeeName(log.performedByEmployee)?.toLowerCase().includes(term)
    );
  });

  // Consecutive rows for the same appointment are grouped so Token No / Patient Name render
  // once per group (rowSpan) instead of repeating on every log entry.
  const groupedRows = [];
  filteredLogs.forEach((log) => {
    const lastGroup = groupedRows[groupedRows.length - 1];
    if (
      lastGroup &&
      lastGroup.appointmentScheduleId === log.appointmentScheduleId
    ) {
      lastGroup.logs.push(log);
    } else {
      groupedRows.push({
        appointmentScheduleId: log.appointmentScheduleId,
        logs: [log],
      });
    }
  });

  const toRow = (log) => ({
    TokenNo: log.fromTokenNo ?? "",
    PatientName: log.fromCustomerName ?? "",
    ScheduleDate: log.fromScheduleDate
      ? moment(log.fromScheduleDate).format("YYYY-MM-DD")
      : "",
    Action: formatActionType(log.actionType),
    Remark: log.remark ?? "",
    PerformedBy: formatEmployeeName(log.performedByEmployee),
    PerformedDate: moment(log.performedDate).format("YYYY-MM-DD h:mm A"),
  });

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
            <html>
                <head>
                    <title>Print Appointment Log Report</title>
                    <style>
                        @media print {
                            body {
                                margin: 0;
                                padding: 20px;
                                font-family: Arial, sans-serif;
                            }
                            .printable-table {
                                width: 100%;
                                border-collapse: collapse;
                            }
                            .printable-table th,
                            .printable-table td {
                                border: 1px solid #000;
                                padding: 8px;
                                text-align: left;
                            }
                            .printable-table th {
                                background-color: #f2f2f2;
                            }
                            @page {
                                size: landscape;
                            }
                        }
                    </style>
                </head>
                <body>
                    <h2>Appointment Log Report</h2>
                    <div class="printable-table">
                        <table>
                            <thead>
                                <tr>
                                    <th>Token No</th>
                                    <th>Patient Name</th>
                                    <th>Schedule Date</th>
                                    <th>Action</th>
                                    <th>Remark</th>
                                    <th>Performed By</th>
                                    <th>Performed Date & Time</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${groupedRows
                                  .map((group) =>
                                    group.logs
                                      .map((log, i) => {
                                        const row = toRow(log);
                                        const tokenCells =
                                          i === 0
                                            ? `
                                        <td rowspan="${group.logs.length}">${row.TokenNo}</td>
                                        <td rowspan="${group.logs.length}">${row.PatientName}</td>
                                      `
                                            : "";
                                        return `
                                    <tr>
                                        ${tokenCells}
                                        <td>${row.ScheduleDate}</td>
                                        <td>${row.Action}</td>
                                        <td>${row.Remark}</td>
                                        <td>${row.PerformedBy}</td>
                                        <td>${row.PerformedDate}</td>
                                    </tr>
                                `;
                                      })
                                      .join(""),
                                  )
                                  .join("")}
                            </tbody>
                        </table>
                    </div>
                </body>
            </html>
        `);
    printWindow.document.close();
    printWindow.print();
  };

  const handleDownloadExcel = () => {
    const rows = [];
    const merges = [];
    groupedRows.forEach((group) => {
      const startRow = rows.length + 1; // +1 for header row
      group.logs.forEach((log, i) => {
        const row = toRow(log);
        if (i > 0) {
          row.TokenNo = "";
          row.PatientName = "";
        }
        rows.push(row);
      });
      if (group.logs.length > 1) {
        const endRow = rows.length; // last row index (1-based, header already offset)
        merges.push({ s: { r: startRow, c: 0 }, e: { r: endRow, c: 0 } });
        merges.push({ s: { r: startRow, c: 1 }, e: { r: endRow, c: 1 } });
      }
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet["!merges"] = merges;
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Appointment Logs");
    XLSX.writeFile(workbook, "Appointment_Log_Report.xlsx");
  };

  return (
    <div className="container-fluid py-3">
      <div className="d-flex align-items-center gap-3 mb-4">
        <span className="d-inline-flex align-items-center justify-content-center bg-primary bg-opacity-10 text-primary rounded-3 fs-4 p-3 lh-1">
          <i className="bi bi-journal-text" aria-hidden="true"></i>
        </span>
        <div>
          <h2 className="h4 fw-semibold mb-0">Appointment Log Report</h2>
          <div className="text-muted small">
            Audit trail of appointment changes for a date range
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div className="d-flex flex-column flex-sm-row gap-2">
            <div
              className="input-group flex-shrink-0"
              style={{ width: "180px" }}
            >
              <span className="input-group-text bg-white">
                <i className="bi bi-calendar3" aria-hidden="true"></i>
              </span>
              <input
                type="date"
                className="form-control"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start date"
              />
            </div>
            <div
              className="input-group flex-shrink-0"
              style={{ width: "180px" }}
            >
              <span className="input-group-text bg-white">
                <i className="bi bi-calendar3" aria-hidden="true"></i>
              </span>
              <input
                type="date"
                className="form-control"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="End date"
              />
            </div>
            <button
              type="button"
              className="btn btn-primary text-nowrap"
              onClick={fetchLogs}
              disabled={loading}
            >
              <i className="bi bi-funnel me-2" aria-hidden="true"></i>
              Filter
            </button>
          </div>
          <div className="input-group" style={{ maxWidth: "320px" }}>
            <span className="input-group-text bg-white">
              <i className="bi bi-search text-muted" aria-hidden="true"></i>
            </span>
            <input
              type="text"
              className="form-control"
              placeholder="Search logs..."
              aria-label="Search logs"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {loading && <SkeletonTable rows={6} cols={7} />}
      {!loading && fetched && filteredLogs.length === 0 && (
        <EmptyState
          title="No logs found"
          message="No appointment logs match the selected filters."
        />
      )}
      {!loading && filteredLogs.length > 0 && (
        <div className="card border-0 shadow-sm">
          <div className="table-responsive scrollable-table-container">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Token No</th>
                  <th>Patient Name</th>
                  <th>Schedule Date</th>
                  <th>Action</th>
                  <th>Remark</th>
                  <th>Performed By</th>
                  <th>Performed Date & Time</th>
                </tr>
              </thead>
              <tbody>
                {groupedRows.map((group) =>
                  group.logs.map((log, i) => (
                    <tr
                      key={log.id}
                      className={i === 0 ? "log-group-start" : undefined}
                    >
                      {i === 0 && (
                        <>
                          <td
                            rowSpan={group.logs.length}
                            className="fw-semibold"
                          >
                            {log.fromTokenNo}
                          </td>
                          <td rowSpan={group.logs.length}>
                            {log.fromCustomerName}
                          </td>
                        </>
                      )}
                      <td>
                        {log.fromScheduleDate
                          ? moment(log.fromScheduleDate).format("YYYY-MM-DD")
                          : ""}
                      </td>
                      <td>{formatActionType(log.actionType)}</td>
                      <td>{log.remark}</td>
                      <td>{formatEmployeeName(log.performedByEmployee)}</td>
                      <td className="text-nowrap">
                        {moment(log.performedDate).format("YYYY-MM-DD h:mm A")}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && filteredLogs.length > 0 && (
        <div className="d-flex justify-content-end gap-2 mt-3">
          <button className="btn btn-outline-primary" onClick={handlePrint}>
            <i className="bi bi-printer me-2" aria-hidden="true"></i>
            Print
          </button>
          <button className="btn btn-primary" onClick={handleDownloadExcel}>
            <i className="bi bi-file-earmark-excel me-2" aria-hidden="true"></i>
            Download as Excel
          </button>
        </div>
      )}
    </div>
  );
};

export default AppointmentLogReport;
