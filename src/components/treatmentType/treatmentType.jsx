import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Form, Modal } from "react-bootstrap";
import {
  createTreatmentType,
  fetchAllTreatmentTypes,
  updateTreatmentType,
} from "../../services/appointmentSchedulerApi";
import SkeletonTable from "../common/SkeletonTable";
import EmptyState from "../common/EmptyState";
import "./treatmentType.css";

const emptyForm = () => ({
  name: "",
  treatmentShortCode: "",
  durationHours: "",
  durationMinutes: "",
  unitPrice: "",
  isActive: true,
});

// Old rows can hold 60+ minutes; fold them into hours so the form is valid and the fix is saved with the edit
const toForm = (t) => {
  const totalMinutes = (t.durationHours || 0) * 60 + (t.durationMinutes || 0);
  return {
    name: t.name,
    treatmentShortCode: t.treatmentShortCode ?? "",
    durationHours: String(Math.floor(totalMinutes / 60)),
    durationMinutes: String(totalMinutes % 60),
    unitPrice: t.unitPrice == null ? "" : String(t.unitPrice),
    isActive: t.isActive,
  };
};

export const formatDuration = (hours, minutes) =>
  [hours ? `${hours}h` : null, minutes ? `${minutes}m` : null]
    .filter(Boolean)
    .join(" ") || "—";

const formatPrice = (price) =>
  price == null
    ? "—"
    : `Rs. ${Number(price).toLocaleString("en-LK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

const wholeNumber = (text) => (text === "" ? 0 : Number(text));

// Mirrors the server rules (TreatmentTypeRequestModel); the server stays the final check
export const validate = (form, types, editing) => {
  const errors = {};

  const name = form.name.trim();
  if (!name) errors.name = "Name is required.";
  else if (name.length > 200) errors.name = "Name can be at most 200 characters.";

  const code = form.treatmentShortCode.trim();
  const codeChanged =
    code.toLowerCase() !== (editing?.treatmentShortCode ?? "").toLowerCase();
  if (code.length > 50) {
    errors.treatmentShortCode = "Short code can be at most 50 characters.";
  } else if (
    code &&
    codeChanged &&
    types.some(
      (t) =>
        t.id !== editing?.id &&
        (t.treatmentShortCode ?? "").toLowerCase() === code.toLowerCase(),
    )
  ) {
    errors.treatmentShortCode = `Short code '${code}' is already used by another treatment type.`;
  }

  const hours = wholeNumber(form.durationHours);
  const minutes = wholeNumber(form.durationMinutes);
  if (!Number.isInteger(hours) || hours < 0 || hours > 23)
    errors.durationHours = "Hours must be a whole number from 0 to 23.";
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59)
    errors.durationMinutes = "Minutes must be a whole number from 0 to 59.";

  if (form.unitPrice !== "") {
    const price = form.unitPrice.trim();
    if (!/^\d+(\.\d{1,2})?$/.test(price) || Number(price) > 9999999.99)
      errors.unitPrice =
        "Unit price must be 0 to 9,999,999.99 with at most 2 decimals.";
  }

  return errors;
};

const toPayload = (form) => ({
  name: form.name.trim(),
  treatmentShortCode: form.treatmentShortCode.trim() || null,
  durationHours: wholeNumber(form.durationHours),
  durationMinutes: wholeNumber(form.durationMinutes),
  unitPrice: form.unitPrice === "" ? null : Number(form.unitPrice),
  isActive: form.isActive,
});

// Server messages: { message, field } for a taken short code, or ASP.NET validation errors keyed by property
const serverErrors = (error) => {
  const data = error.response?.data;
  if (data?.field && data?.message) return { fields: { [data.field]: data.message } };
  if (data?.errors) {
    const fields = {};
    Object.entries(data.errors).forEach(([key, messages]) => {
      fields[key.charAt(0).toLowerCase() + key.slice(1)] = messages[0];
    });
    return { fields };
  }
  return { form: "Could not save the treatment type. Please try again." };
};

const byName = (a, b) => a.name.localeCompare(b.name);

const TreatmentType = () => {
  const [types, setTypes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all"); // all | active | inactive
  const [notice, setNotice] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null); // the row being edited, null when adding
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      setTypes(await fetchAllTreatmentTypes());
    } catch (error) {
      console.error("Failed to load treatment types:", error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const term = search.trim().toLowerCase();
  const activeCount = types.filter((t) => t.isActive).length;
  const visible = useMemo(
    () =>
      types.filter(
        (t) =>
          (status === "all" || (status === "active") === t.isActive) &&
          (!term ||
            t.name.toLowerCase().includes(term) ||
            (t.treatmentShortCode ?? "").toLowerCase().includes(term)),
      ),
    [types, status, term],
  );

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (type) => {
    setEditing(type);
    setForm(toForm(type));
    setErrors({});
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (!submitting) setModalOpen(false);
  };

  const setField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const found = validate(form, types, editing);
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      const payload = toPayload(form);
      const saved = editing
        ? await updateTreatmentType(editing.id, payload)
        : await createTreatmentType(payload);

      setTypes((prev) =>
        (editing ? prev.map((t) => (t.id === saved.id ? saved : t)) : [...prev, saved]).sort(byName),
      );
      setNotice(`Treatment type '${saved.name}' ${editing ? "updated" : "added"}.`);
      setModalOpen(false);
    } catch (error) {
      console.error("Failed to save treatment type:", error);
      const result = serverErrors(error);
      setErrors(result.fields || {});
      setFormError(result.form || "");
    } finally {
      setSubmitting(false);
    }
  };

  const statusButton = (value, label, count) => (
    <button
      type="button"
      className={`btn btn-sm w-auto ${status === value ? "btn-primary" : "btn-outline-secondary"}`}
      onClick={() => setStatus(value)}
    >
      {label} ({count})
    </button>
  );

  const field = (name) => ({
    isInvalid: !!errors[name],
    onChange: (e) => setField(name, e.target.value),
    value: form[name],
  });

  return (
    <div className="treatment-types-page">
      <div className="treatment-types-title">
        <h2 className="treatment-types-header">Treatment Types</h2>
        <Button className="w-auto" onClick={openAdd}>
          + Add Treatment Type
        </Button>
      </div>

      {notice && (
        <div className="alert alert-success py-2" role="status">
          {notice}
        </div>
      )}

      <div className="treatment-types-toolbar">
        <input
          type="search"
          className="form-control"
          placeholder="Search by name or short code"
          aria-label="Search treatment types"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="treatment-types-filters">
          {statusButton("all", "All", types.length)}
          {statusButton("active", "Active", activeCount)}
          {statusButton("inactive", "Inactive", types.length - activeCount)}
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={6} cols={6} />
      ) : loadFailed ? (
        <div className="alert alert-danger d-flex justify-content-between align-items-center" role="alert">
          <span>Could not load the treatment types.</span>
          <Button variant="outline-danger" size="sm" className="w-auto" onClick={load}>
            Retry
          </Button>
        </div>
      ) : types.length === 0 ? (
        <EmptyState title="No treatment types yet" message="Add the first one with the button above." />
      ) : visible.length === 0 ? (
        <EmptyState title="No matches" message="No treatment types match the search or filter." />
      ) : (
        <div className="treatment-types-table-wrap">
          <table className="table table-striped treatment-types-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Short Code</th>
                <th>Duration</th>
                <th className="text-end">Unit Price</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.map((t) => (
                <tr key={t.id} className={t.isActive ? "" : "treatment-type-inactive"}>
                  <td className="treatment-type-name">{t.name}</td>
                  <td>{t.treatmentShortCode || "—"}</td>
                  <td>{formatDuration(t.durationHours, t.durationMinutes)}</td>
                  <td className="text-end">{formatPrice(t.unitPrice)}</td>
                  <td>
                    <span className={`badge ${t.isActive ? "bg-success" : "bg-secondary"}`}>
                      {t.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="actions">
                    <Button variant="outline-primary" size="sm" className="w-auto" onClick={() => openEdit(t)}>
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal show={modalOpen} onHide={closeModal} centered backdrop="static">
        <Form noValidate onSubmit={handleSubmit}>
          <Modal.Header closeButton={!submitting}>
            <Modal.Title>{editing ? "Edit Treatment Type" : "Add Treatment Type"}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {formError && (
              <div className="alert alert-danger py-2" role="alert">
                {formError}
              </div>
            )}

            <Form.Group className="mb-3" controlId="ttName">
              <Form.Label>
                Name <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control type="text" maxLength={200} {...field("name")} />
              <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group className="mb-3" controlId="ttShortCode">
              <Form.Label>Short Code</Form.Label>
              <Form.Control type="text" maxLength={50} {...field("treatmentShortCode")} />
              <Form.Text muted>
                Also the item code used to look up item modes. Must be unique.
              </Form.Text>
              <Form.Control.Feedback type="invalid">{errors.treatmentShortCode}</Form.Control.Feedback>
            </Form.Group>

            <div className="row g-3 mb-3">
              <Form.Group className="col-6" controlId="ttHours">
                <Form.Label>Duration (hours)</Form.Label>
                <Form.Control type="number" min="0" max="23" step="1" placeholder="0" {...field("durationHours")} />
                <Form.Control.Feedback type="invalid">{errors.durationHours}</Form.Control.Feedback>
              </Form.Group>
              <Form.Group className="col-6" controlId="ttMinutes">
                <Form.Label>Duration (minutes)</Form.Label>
                <Form.Control type="number" min="0" max="59" step="1" placeholder="0" {...field("durationMinutes")} />
                <Form.Control.Feedback type="invalid">{errors.durationMinutes}</Form.Control.Feedback>
              </Form.Group>
            </div>

            <Form.Group className="mb-3" controlId="ttPrice">
              <Form.Label>Unit Price (Rs.)</Form.Label>
              <Form.Control type="number" min="0" step="0.01" placeholder="Leave empty if not priced" {...field("unitPrice")} />
              <Form.Control.Feedback type="invalid">{errors.unitPrice}</Form.Control.Feedback>
            </Form.Group>

            <Form.Check
              type="switch"
              id="ttActive"
              label="Active"
              checked={form.isActive}
              onChange={(e) => setField("isActive", e.target.checked)}
            />
            <Form.Text muted>
              Inactive treatment types are hidden from the schedulers and Token Generate. Existing appointments keep them.
            </Form.Text>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" className="w-auto" onClick={closeModal} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" className="w-auto" disabled={submitting}>
              {submitting ? "Saving..." : editing ? "Save Changes" : "Add Treatment Type"}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
};

export default TreatmentType;
