"use client";

import { FormControlLabel, Switch, Typography } from "@mui/material";
import { CORAL } from "@/app/constants";

/** On/off field with the height and border of a text field. */
export default function SwitchBox({ label, checked, onChange, onText = "On", offText = "Off" }: Readonly<{
  /** Accessible name. */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  onText?: string;
  offText?: string;
}>) {
  return (
    <FormControlLabel
      labelPlacement="start"
      sx={{
        m: 0, width: "100%", height: 40, pl: "12px", pr: "4px", justifyContent: "space-between",
        border: "1px solid", borderColor: "divider", borderRadius: "10px", backgroundColor: "background.paper",
      }}
      control={
        <Switch checked={checked} onChange={(event) => onChange(event.target.checked)} slotProps={{ input: { role: "switch", "aria-label": label } }}
          sx={{
            "& .MuiSwitch-switchBase.Mui-checked": { color: CORAL },
            "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { backgroundColor: CORAL },
          }} />
      }
      label={<Typography component="span" sx={{ fontSize: "13px" }}>{checked ? onText : offText}</Typography>}
    />
  );
}
