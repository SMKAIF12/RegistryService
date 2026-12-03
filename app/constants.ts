/** The few portal constants the copied shared components use (from the portal's app/constants.ts). */
export const CORAL = "#f05742";

export const FIELD_LABEL_SX = {
  fontSize: "12px",
  lineHeight: "18px",
  fontWeight: 600,
  color: "text.primary",
  mb: 0.75,
};

export const FIELD_SX = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "10px",
    backgroundColor: "background.paper",
    "& fieldset": { borderColor: "divider" },
    "&:hover:not(.Mui-error):not(.Mui-focused) fieldset": { borderColor: "action.active" },
    "&.Mui-focused:not(.Mui-error) fieldset": { borderColor: CORAL, borderWidth: 1 },
    "&.Mui-error fieldset, &.Mui-error.Mui-focused fieldset": { borderColor: "error.main", borderWidth: 1 },
    "&.MuiInputBase-multiline": { padding: "9.5px 12px" },
  },
  "& .MuiOutlinedInput-input:not(.MuiInputBase-inputMultiline)": { padding: "9.5px 12px" },
  "& .MuiInputLabel-root.Mui-focused:not(.Mui-error)": { color: CORAL },
  "& .MuiInputLabel-root.Mui-error": { color: "error.main" },
} as const;
