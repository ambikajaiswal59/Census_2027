import { useState } from "react";

// Subscribe form shown on the end screen. Frontend only for now: the values are checked
// here and passed to `onSubmit`. The backend and database are connected later.
const FORM_FIELDS = [
  { name: "username", label: "Username", type: "text", required: true },
  { name: "email", label: "Email", type: "email", required: true },
  { name: "phone", label: "Phone", type: "tel", required: true },
  { name: "organisation", label: "University / Company name", type: "text", required: true },
  { name: "department", label: "Department", type: "text", required: true },
  { name: "designation", label: "Designation", type: "text", required: true },
];

function validateSubscription(values) {
  const errors = {};
  FORM_FIELDS.forEach(({ name, label, required }) => {
    if (required && !values[name]?.trim()) errors[name] = `${label} is required`;
  });
  if (values.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = "Enter a valid email address";
  }
  if (values.phone?.trim() && !/^\d{10}$/.test(values.phone.replace(/[\s+-]/g, "").replace(/^91/, ""))) {
    errors.phone = "Enter a 10-digit phone number";
  }
  return errors;
}

export default function SubscribeForm({ onBack, onSubmit }) {
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = validateSubscription(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await onSubmit?.(values); // later: POST to the backend
      setDone(true);
    } catch {
      setErrors({ form: "Could not save your details. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <h3 className="text-[15px] font-extrabold text-[#0F2A4A] sm:text-xl">
          Thank you for subscribing!
        </h3>
        <button type="button" onClick={onBack} className="rounded-full bg-[#0F2A4A] px-5 py-2 text-sm font-bold text-[#F2C078] hover:bg-[#16385E]">
          Back
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex w-full max-w-md flex-col gap-2 text-left">
      <h3 className="text-center text-[15px] font-extrabold text-[#0F2A4A] sm:text-lg">Subscribe</h3>

      {FORM_FIELDS.map(({ name, label, type, required }) => (
        <label key={name} className="flex flex-col gap-0.5 text-[12px] font-semibold text-[#0F2A4A]">
          <span>
            {label}
            {required ? <span className="text-red-600"> *</span> : null}
          </span>
          <input
            type={type}
            value={values[name] ?? ""}
            onChange={(event) => setValues((v) => ({ ...v, [name]: event.target.value }))}
            aria-invalid={Boolean(errors[name])}
            className={`h-8 rounded-md border px-2 text-[13px] font-normal text-[#0F2A4A] focus:outline-none focus:ring-2 focus:ring-[#F2C078] ${errors[name] ? "border-red-500" : "border-[#C9D1DD]"}`}
          />
          {errors[name] && <span className="text-[11px] font-normal text-red-600">{errors[name]}</span>}
        </label>
      ))}

      {errors.form && <p className="m-0 text-[12px] text-red-600 ">{errors.form}</p>}

      <div className="mt-1 flex justify-center gap-2">
        <button type="button" onClick={onBack} className="rounded-full border border-[#0F2A4A] px-4 py-1.5 text-sm font-semibold text-[#0F2A4A] hover:bg-[#EEF2F8]">
          Back
        </button>
        <button type="submit" disabled={saving} className="rounded-full bg-[#0F2A4A] px-5 py-1.5 text-sm font-bold text-[#F2C078] hover:bg-[#16385E] disabled:opacity-60">
          {saving ? "Saving…" : "Submit"}
        </button>
      </div>
    </form>
  );
}