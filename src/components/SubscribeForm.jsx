import { useState } from "react";

// Subscribe flow: 1) email  2) 6-digit OTP sent to that email  3) the other details.
// The backend does the real checks (sending and verifying the OTP, saving the details).
const DETAIL_FIELDS = [
  { name: "username", label: "Name", type: "text" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "organisation", label: "University / Company name", type: "text" },
  { name: "department", label: "Department", type: "text" },
  { name: "designation", label: "Designation", type: "text" },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isPhone = (value) =>
  /^\d{10}$/.test(value.replace(/[\s+-]/g, "").replace(/^91/, ""));

function validateEmail(value) {
  if (!value.trim()) return "Email is required";
  if (!EMAIL_RE.test(value.trim())) return "Enter a valid email address";
  return null;
}

function validateDetails(values) {
  const errors = {};
  DETAIL_FIELDS.forEach(({ name, label }) => {
    if (!values[name]?.trim()) errors[name] = `${label} is required`;
  });
  if (values.phone?.trim() && !isPhone(values.phone)) {
    errors.phone = "Enter a 10-digit phone number";
  }
  return errors;
}

const inputClass = (invalid) =>
  `h-8 rounded-md border px-2 text-[13px] font-normal text-[#0F2A4A] focus:outline-none focus:ring-2 focus:ring-[#F2C078] ${invalid ? "border-red-500" : "border-[#C9D1DD]"}`;

function Field({ label, error, required, children }) {
  return (
    <label className="flex flex-col gap-0.5 text-[12px] font-semibold text-[#0F2A4A]">
      <span>
        {label}
        {required ? <span className="text-red-600"> *</span> : null}
      </span>
      {children}
      {error && <span className="text-[11px] font-normal text-red-600">{error}</span>}
    </label>
  );
}

const buttonClass =
  "rounded-full bg-[#0F2A4A] px-5 py-1.5 text-sm font-bold text-[#F2C078] hover:bg-[#16385E] disabled:opacity-60";
const backClass =
  "rounded-full border border-[#0F2A4A] px-4 py-1.5 text-sm font-semibold text-[#0F2A4A] hover:bg-[#EEF2F8]";

export default function SubscribeForm({ onBack, onSendOtp, onVerifyOtp, onSubmit }) {
  const [step, setStep] = useState("email"); // email -> otp -> details -> done
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const setField = (name) => (event) =>
    setValues((v) => ({ ...v, [name]: event.target.value }));

  // Runs one backend step; shows a message when it fails and moves on when it works.
  const run = async (action, failMessage, next) => {
    setBusy(true);
    try {
      await action();
      setErrors({});
      if (next) next();
    } catch {
      setErrors({ form: failMessage });
    } finally {
      setBusy(false);
    }
  };

  const handleEmail = (event) => {
    event.preventDefault();
    const error = validateEmail(email);
    if (error) return setErrors({ email: error });
    run(
      () => onSendOtp?.(email.trim()),
      "Could not send the OTP. Please try again.",
      () => setStep("otp"),
    );
  };

  const handleOtp = (event) => {
    event.preventDefault();
    if (!/^\d{6}$/.test(otp.trim())) return setErrors({ otp: "Enter the 6-digit OTP" });
    run(
      () => onVerifyOtp?.(email.trim(), otp.trim()),
      "The OTP is wrong or has expired.",
      () => setStep("details"),
    );
  };

  const handleDetails = (event) => {
    event.preventDefault();
    const found = validateDetails(values);
    if (Object.keys(found).length) return setErrors(found);
    const details = Object.fromEntries(
      DETAIL_FIELDS.map(({ name }) => [name, values[name].trim()]),
    );
    run(
      () => onSubmit?.({ email: email.trim(), ...details }),
      "Could not save your details. Please try again.",
      () => setStep("done"),
    );
  };

  if (step === "done") {
    return (
      <div className="flex flex-col items-center gap-3 text-center">
        <h3 className="text-[15px] font-extrabold text-[#0F2A4A] sm:text-xl">
          Thank you for subscribing!
        </h3>
        <button type="button" onClick={onBack} className={buttonClass}>
          Back
        </button>
      </div>
    );
  }

  if (step === "email") {
    return (
      <form onSubmit={handleEmail} noValidate className="flex w-full max-w-md flex-col gap-3 text-left">
        <h3 className="text-center text-[15px] font-extrabold text-[#0F2A4A] sm:text-lg">Subscribe</h3>
        <p className="m-0 text-center text-[12px] text-[#4A5A70]">
          Enter your email. We will send a 6-digit OTP to verify it.
        </p>
        <Field label="Email" required error={errors.email}>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            className={inputClass(errors.email)}
          />
        </Field>
        {errors.form && <p className="m-0 text-[12px] text-red-600">{errors.form}</p>}
        <div className="mt-1 flex justify-center gap-2">
          <button type="button" onClick={onBack} className={backClass}>Back</button>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? "Sending…" : "Send OTP"}
          </button>
        </div>
      </form>
    );
  }

  if (step === "otp") {
    return (
      <form onSubmit={handleOtp} noValidate className="flex w-full max-w-md flex-col gap-3 text-left">
        <h3 className="text-center text-[15px] font-extrabold text-[#0F2A4A] sm:text-lg">Enter OTP</h3>
        <p className="m-0 text-center text-[12px] text-[#4A5A70]">
          We sent a 6-digit code to <strong>{email.trim()}</strong>.
        </p>
        <Field label="OTP" required error={errors.otp}>
          <input
            inputMode="numeric"
            maxLength={6}
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
            aria-invalid={Boolean(errors.otp)}
            className={inputClass(errors.otp)}
          />
        </Field>
        {errors.form && <p className="m-0 text-[12px] text-red-600">{errors.form}</p>}
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => setStep("email")} className={backClass}>Back</button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => onSendOtp?.(email.trim()), "Could not resend the OTP.")}
            className={backClass}
          >
            Resend OTP
          </button>
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? "Verifying…" : "Verify"}
          </button>
        </div>
      </form>
    );
  }

  // step === "details"
  return (
    <form onSubmit={handleDetails} noValidate className="flex w-full max-w-md flex-col gap-2 text-left">
      <h3 className="text-center text-[15px] font-extrabold text-[#0F2A4A] sm:text-lg">Your details</h3>
      <p className="m-0 text-center text-[12px] text-[#4A5A70]">
        Email verified: <strong>{email.trim()}</strong>
      </p>

      {DETAIL_FIELDS.map(({ name, label, type }) => (
        <Field key={name} label={label} required error={errors[name]}>
          <input
            type={type}
            value={values[name] ?? ""}
            onChange={setField(name)}
            aria-invalid={Boolean(errors[name])}
            className={inputClass(errors[name])}
          />
        </Field>
      ))}

      {errors.form && <p className="m-0 text-[12px] text-red-600">{errors.form}</p>}

      <div className="mt-1 flex justify-center gap-2">
        <button type="button" onClick={() => setStep("otp")} className={backClass}>Back</button>
        <button type="submit" disabled={busy} className={buttonClass}>
          {busy ? "Saving…" : "Submit"}
        </button>
      </div>
    </form>
  );
}