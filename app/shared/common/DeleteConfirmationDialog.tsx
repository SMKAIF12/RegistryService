"use client";

import { useState, type ReactNode } from "react";
import { Box, Button, Dialog, IconButton, TextField, Typography } from "@mui/material";
import type { Theme } from "@mui/material/styles";
import { TriangleAlert, X } from "lucide-react";

interface DeleteConfirmationDialogProps {
  open: boolean;
  /** Lower-case noun used in the copy, e.g. "agent" gives "Delete Agent" and "Delete this agent". */
  entity: string;
  /** Name the user must type to enable deletion. */
  name?: string;
  /** Small caption under the name, e.g. "Agent Configuration". */
  kindLabel: string;
  icon: ReactNode;
  /** Bullet points under "Deleting this {entity} will:". */
  consequences: string[];
  deleting?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const dark = (theme: Theme) => theme.palette.mode === "dark";
const border = (theme: Theme) => (dark(theme) ? "#303b4c" : "#dce4ef");
const foreground = (theme: Theme) => (dark(theme) ? "#e4eaf3" : "#09264c");
const muted = (theme: Theme) => (dark(theme) ? "#a3b1c7" : "#64748b");
const tint = (theme: Theme) => (dark(theme) ? "#302725" : "#fff8f6");

function Content({ entity, name, kindLabel, icon, consequences, deleting, onClose, onConfirm }: Omit<DeleteConfirmationDialogProps, "open" | "name"> & { name: string }) {
  const [typed, setTyped] = useState("");
  const noun = entity.charAt(0).toUpperCase() + entity.slice(1);
  const confirmed = typed.trim() === name.trim();
  const submit = () => { if (confirmed && !deleting) onConfirm(); };
  return <>
    <Box sx={(theme) => ({ display: "flex", alignItems: "center", gap: 1.75, px: 3, py: 2.5, bgcolor: tint(theme), borderBottom: `1px solid ${border(theme)}` })}>
      <Box aria-hidden="true" sx={{ display: "grid", placeItems: "center", flexShrink: 0, width: 46, height: 46, borderRadius: "13px", bgcolor: "#f05742", color: "#fff", boxShadow: "0 6px 14px #f0574233" }}>
        <TriangleAlert size={22} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography id="delete-confirmation-title" component="h2" sx={{ fontSize: 18, lineHeight: 1.4, fontWeight: 700 }}>Delete {noun}</Typography>
        <Typography sx={(theme) => ({ fontSize: 12, color: muted(theme) })}>Verify deletion request</Typography>
      </Box>
      <IconButton aria-label="Close" disabled={deleting} onClick={onClose} sx={(theme) => ({ color: muted(theme), "&:hover": { color: "#f05742" } })}><X size={20} /></IconButton>
    </Box>

    <Box sx={{ px: 3, py: 2.5, display: "grid", gap: 2.25 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
        <Box aria-hidden="true" sx={(theme) => ({ display: "grid", placeItems: "center", flexShrink: 0, width: 44, height: 44, borderRadius: "50%", bgcolor: tint(theme), color: "#f05742", border: `1px solid ${border(theme)}` })}>{icon}</Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>{name}</Typography>
          <Typography sx={(theme) => ({ fontSize: 12, color: muted(theme) })}>{kindLabel}</Typography>
        </Box>
      </Box>

      <Box role="note" sx={(theme) => ({
        p: 2, borderRadius: "10px", color: dark(theme) ? "#ffb4ab" : "#b42318",
        bgcolor: dark(theme) ? "#2b1d1c" : "#fff7f6", border: `1px solid ${dark(theme) ? "#5a2d29" : "#f8d4d0"}`,
      })}>
        <Typography sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 14, fontWeight: 700, color: "inherit" }}>
          <TriangleAlert size={16} aria-hidden="true" />This action cannot be undone.
        </Typography>
        <Typography sx={{ mt: 1.25, fontSize: 12, fontWeight: 700, color: "inherit" }}>Deleting this {entity} will:</Typography>
        <Box component="ul" sx={(theme) => ({ m: 0, mt: 0.75, pl: 3, color: foreground(theme), fontSize: 12, lineHeight: 1.9 })}>
          {consequences.map(item => <li key={item}>{item}</li>)}
        </Box>
      </Box>

      <Box>
        <Typography component="label" htmlFor="delete-confirmation-input" sx={(theme) => ({ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.75, mb: 1, fontSize: 12, fontWeight: 600, color: muted(theme) })}>
          To confirm, type
          <Box component="code" sx={(theme) => ({ px: 1, py: 0.25, borderRadius: "6px", bgcolor: dark(theme) ? "#293646" : "#ecf1f6", color: foreground(theme), fontSize: 12, fontWeight: 600, overflowWrap: "anywhere" })}>{name}</Box>
        </Typography>
        <TextField id="delete-confirmation-input" fullWidth size="small" autoComplete="off" autoFocus value={typed} placeholder={name} disabled={deleting}
          onChange={event => setTyped(event.target.value)} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); submit(); } }}
          slotProps={{ htmlInput: { "aria-label": `Type ${name} to confirm deletion`, spellCheck: false } }}
          sx={(theme) => ({
            "& .MuiOutlinedInput-root": { borderRadius: "10px", fontSize: 14, bgcolor: dark(theme) ? "transparent" : "#fff", "& fieldset": { borderColor: border(theme) }, "&:hover fieldset": { borderColor: "#f05742" }, "&.Mui-focused fieldset": { borderColor: "#f05742", borderWidth: 1 } },
            "& input": { py: 1.5 },
          })} />
      </Box>
    </Box>

    <Box sx={(theme) => ({ display: "flex", alignItems: "center", gap: 1.5, px: 3, py: 2.25, borderTop: `1px solid ${border(theme)}` })}>
      <Button variant="outlined" disabled={deleting} onClick={onClose}
        sx={(theme) => ({ minHeight: 40, px: 3, borderRadius: "10px", textTransform: "none", fontSize: 13, fontWeight: 600, color: foreground(theme), borderColor: border(theme), "&:hover": { borderColor: "#f05742", bgcolor: tint(theme) } })}>Back</Button>
      <Button variant="contained" color="error" disableElevation fullWidth disabled={!confirmed || deleting} onClick={submit}
        sx={{ minHeight: 40, borderRadius: "10px", textTransform: "none", fontSize: 13, fontWeight: 600 }}>{deleting ? "Deleting..." : `Delete this ${entity}`}</Button>
    </Box>
  </>;
}

/** Destructive confirmation that requires typing the item's name before the delete button is enabled. */
export default function DeleteConfirmationDialog({ open, name, ...rest }: DeleteConfirmationDialogProps) {
  // Keep the name while the closing transition runs, after the caller has already cleared its target.
  const [lastName, setLastName] = useState(name ?? "");
  if (name && name !== lastName) setLastName(name);
  return (
    <Dialog open={open} onClose={() => { if (!rest.deleting) rest.onClose(); }} aria-labelledby="delete-confirmation-title" fullWidth maxWidth="xs"
      slotProps={{ paper: { sx: (theme) => ({ width: 480, maxWidth: "calc(100vw - 32px)", borderRadius: "16px", backgroundImage: "none", color: foreground(theme), overflow: "hidden" }) } }}>
      <Content name={lastName} {...rest} />
    </Dialog>
  );
}
